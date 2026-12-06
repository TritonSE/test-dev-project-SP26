import Ranking from "../models/Rankings";
import Submission from "../models/Submission";
import Team from "../models/Team";
import { getPresignedImageUrl } from "../utils/s3";

import type { Submission as SubmissionData } from "../models/Submission";
import type { Request, Response } from "express";
import type { ClientSession, HydratedDocument, Types } from "mongoose";

const resolvePhotoUrls = async (photoKeys: string[]) =>
  Promise.all(photoKeys.map(async (key) => getPresignedImageUrl(key)));

class MissingAllocatedTeamsError extends Error {}

const formatPlace = (place: number) => {
  const lastTwoDigits = place % 100;
  const suffix =
    lastTwoDigits >= 11 && lastTwoDigits <= 13
      ? "th"
      : place % 10 === 1
        ? "st"
        : place % 10 === 2
          ? "nd"
          : place % 10 === 3
            ? "rd"
            : "th";

  return `${place}${suffix}`;
};

const saveRankingIfChanged = async (
  teams: Awaited<ReturnType<typeof Team.find>>,
  submissionId: Types.ObjectId,
  session: ClientSession,
) => {
  const rankedTeams = [...teams].sort(
    (left, right) => right.points - left.points || left.teamName.localeCompare(right.teamName),
  );
  const latestRanking = await Ranking.findOne().sort({ createdAt: -1, _id: -1 }).session(session);
  const previousOrder = (latestRanking?.rankings ?? []).map((teamId) => teamId.toString());
  const currentOrder = rankedTeams.map((team) => team._id.toString());

  if (
    latestRanking &&
    previousOrder.length === currentOrder.length &&
    previousOrder.every((teamId, index) => teamId === currentOrder[index])
  ) {
    return;
  }

  const previousPositions = new Map(previousOrder.map((teamId, index) => [teamId, index]));
  const promotedTeam =
    rankedTeams.find((team, index) => {
      const previousPosition = previousPositions.get(team._id.toString());
      return previousPosition === undefined || previousPosition > index;
    }) ?? rankedTeams[0];
  const promotedPlace = rankedTeams.findIndex(
    (team) => team._id.toString() === promotedTeam._id.toString(),
  );

  await Ranking.create(
    [
      {
        message: `${promotedTeam.teamName} is now in ${formatPlace(promotedPlace + 1)} Place!`,
        rankings: rankedTeams.map((team) => team._id),
        source: "submission",
        submission: submissionId,
      },
    ],
    { session },
  );
};

export const getSubmissions = async (req: Request, res: Response) => {
  try {
    const { status } = req.query;
    const filter: Record<string, unknown> = {};
    if (status && typeof status === "string") {
      filter.status = status;
    }
    const submissions = await Submission.find(filter);

    const submissionsWithUrls = await Promise.all(
      submissions.map(async (submission) => {
        const photoUrls = await resolvePhotoUrls(submission.photoKeys);
        return {
          ...submission.toObject(),
          photoUrls,
        };
      }),
    );

    res.status(200).json(submissionsWithUrls);
  } catch (error) {
    console.error("Error fetching submissions:", error);
    res.status(500).json({ error: "Failed to fetch submissions" });
  }
};

export const createSubmission = async (req: Request, res: Response) => {
  try {
    const newSubmission = new Submission(req.body);
    const savedSubmission = await newSubmission.save();
    res.status(201).json(savedSubmission);
  } catch (error) {
    console.error("Error creating submission:", error);
    res.status(500).json({ error: "Failed to create submission" });
  }
};

type UpdateSubmissionBody = Partial<{
  photoKeys: string[];
  eventName: string;
  date: Date;
  location: string;
  pointAllocation: { team: string; points: number }[];
  status: "pending" | "approved" | "rejected";
  member: string;
}>;

export const updateSubmission = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const body = req.body as UpdateSubmissionBody;
    if (body.status === undefined) {
      const updatedSubmission = await Submission.findByIdAndUpdate(id, body, {
        new: true,
        runValidators: true,
      });
      if (!updatedSubmission) {
        return res.status(404).json({ error: "Submission not found." });
      }

      const photoUrls = await resolvePhotoUrls(updatedSubmission.photoKeys);
      return res.status(200).json({ ...updatedSubmission.toObject(), photoUrls });
    }

    if (!["pending", "approved", "rejected"].includes(body.status)) {
      return res.status(400).json({ error: "Invalid submission status." });
    }

    const { status } = body;
    const submissionUpdates = { ...body };
    delete submissionUpdates.status;

    const session = await Submission.startSession();
    let transactionResult:
      | { kind: "notFound" }
      | { kind: "conflict" }
      | { kind: "updated"; submission: HydratedDocument<SubmissionData> }
      | undefined;
    try {
      transactionResult = await session.withTransaction(async () => {
        const submission = await Submission.findById(id).session(session);
        if (!submission) {
          return { kind: "notFound" as const };
        }

        if (submission.status !== status && submission.status !== "pending") {
          return { kind: "conflict" as const };
        }

        const shouldApplyPoints = status === "approved" && submission.status !== "approved";
        submission.set(submissionUpdates);
        submission.status = status;
        submission.reviewedAt = status === "pending" ? null : new Date();
        await submission.save({ session });

        if (shouldApplyPoints) {
          const pointsByTeam = new Map<string, number>();
          for (const allocation of submission.pointAllocation) {
            const teamId = allocation.team.toString();
            pointsByTeam.set(teamId, (pointsByTeam.get(teamId) ?? 0) + allocation.points);
          }

          const allocatedTeamIds = [...pointsByTeam.keys()];
          const existingTeams = await Team.find({ _id: { $in: allocatedTeamIds } })
            .select("_id")
            .session(session);
          if (existingTeams.length !== allocatedTeamIds.length) {
            throw new MissingAllocatedTeamsError("A point allocation references a missing team.");
          }

          if (allocatedTeamIds.length > 0) {
            await Team.bulkWrite(
              [...pointsByTeam].map(([teamId, points]) => ({
                updateOne: {
                  filter: { _id: teamId },
                  update: { $inc: { points } },
                },
              })),
              { session },
            );
          }

          const teams = await Team.find().session(session);
          await saveRankingIfChanged(teams, submission._id, session);
        }

        return { kind: "updated" as const, submission };
      });
    } finally {
      await session.endSession();
    }

    if (!transactionResult) {
      return res.status(500).json({ error: "Failed to update submission" });
    }
    if (transactionResult.kind === "notFound") {
      return res.status(404).json({ error: "Submission not found." });
    }
    if (transactionResult.kind === "conflict") {
      return res.status(409).json({ error: "A reviewed submission cannot change status." });
    }

    const photoUrls = await resolvePhotoUrls(transactionResult.submission.photoKeys);
    res.status(200).json({ ...transactionResult.submission.toObject(), photoUrls });
  } catch (error) {
    console.error("Error updating submission:", error);
    if (error instanceof MissingAllocatedTeamsError) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: "Failed to update submission" });
  }
};

export const deleteSubmission = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const deletedSubmission = await Submission.findByIdAndDelete(id);
    if (!deletedSubmission) {
      return res.status(404).json({ error: "Submission not found." });
    }
    res.status(200).json({ message: "Submission deleted successfully." });
  } catch (error) {
    console.error("Error deleting submission:", error);
    res.status(500).json({ error: "Failed to delete submission" });
  }
};
