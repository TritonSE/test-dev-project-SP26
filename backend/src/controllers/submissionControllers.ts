import Ranking from "../models/Rankings";
import { Types } from "mongoose";

import Member from "../models/Member";
import Submission from "../models/Submission";
import Team from "../models/Team";
import { deleteFileFromS3, getPresignedImageUrl, uploadFileToS3 } from "../utils/s3";

import type { Submission as SubmissionData } from "../models/Submission";
import type { Request, Response } from "express";
import type { ClientSession, HydratedDocument } from "mongoose";

type SubmissionTagInput = {
  memberId: string;
  photoIndex: number;
  x: number;
  y: number;
};

type ParsedSubmissionBody = {
  eventName: string;
  date: string;
  location: string;
  tags: SubmissionTagInput[];
  pvpHandling: "yes" | "no";
  pvpTargetTeam?: string;
};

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
  const files = Array.isArray(req.files) ? req.files : [];
  const { submission } = req.body as { submission: ParsedSubmissionBody };
  const { eventName, date, location, tags, pvpHandling, pvpTargetTeam } = submission;

  const photoKeys: string[] = [];
  try {
    if (!req.session.codeVerified || !req.session.memberId) {
      return res.status(401).json({ error: "You must be logged in to submit." });
    }

    const submitter = await Member.findById(req.session.memberId);
    if (!submitter) {
      return res.status(401).json({ error: "Your logged-in member could not be found." });
    }

    const uniqueMemberIds = [...new Set(tags.map((tag) => tag.memberId))];
    const taggedMembers = await Member.find({
      _id: { $in: uniqueMemberIds.map((id) => new Types.ObjectId(id)) },
    });
    if (taggedMembers.length !== uniqueMemberIds.length) {
      return res.status(400).json({ error: "One or more tagged members could not be found." });
    }

    // One point per unique member, even if they appear in multiple photo tags.
    const pointsByTeam = new Map<string, number>();
    for (const member of taggedMembers) {
      const teamId = member.team.toString();
      pointsByTeam.set(teamId, (pointsByTeam.get(teamId) ?? 0) + 1);
    }

    const teamIds = [...pointsByTeam.keys()];
    const existingTeams = await Team.find({ _id: { $in: teamIds } }).select("_id");
    if (existingTeams.length !== teamIds.length) {
      return res.status(400).json({ error: "One or more tagged member teams could not be found." });
    }

    const pvpPoints = taggedMembers.filter((member) => member.isPVP).length;
    let pvpTargetTeamId: Types.ObjectId | undefined;
    if (pvpHandling === "yes") {
      if (!pvpTargetTeam || !Types.ObjectId.isValid(pvpTargetTeam)) {
        return res
          .status(400)
          .json({ error: "A PVP target team is required when PVP handling is yes." });
      }
      const pvpTargetTeamDoc = await Team.findById(pvpTargetTeam).select("_id");
      if (!pvpTargetTeamDoc) {
        return res.status(400).json({ error: "The PVP target team could not be found." });
      }
      pvpTargetTeamId = pvpTargetTeamDoc._id;
    }

    const uploads = await Promise.allSettled(
      files.map(async (file) => {
        return await uploadFileToS3(file.buffer, file.originalname, file.mimetype);
      }),
    );
    for (const result of uploads) {
      if (result.status === "fulfilled") {
        photoKeys.push(result.value);
      }
    }
    const failedUpload = uploads.find((result) => result.status === "rejected");
    if (failedUpload?.status === "rejected") {
      throw failedUpload.reason;
    }

    const savedSubmission = await new Submission({
      photoKeys,
      eventName: eventName.trim(),
      date: new Date(date),
      location: location.trim(),
      pointAllocation: teamIds.map((team) => ({ team, points: pointsByTeam.get(team) ?? 0 })),
      tags: tags.map(({ memberId, photoIndex, x, y }) => ({
        member: memberId,
        photoIndex,
        x,
        y,
      })),
      pvpHandling,
      ...(pvpHandling === "yes" ? { pvpTargetTeam: pvpTargetTeamId, pvpPoints } : {}),
      member: submitter._id,
      status: "pending",
    }).save();

    res.status(201).json(savedSubmission);
  } catch (error) {
    const cleanupResults = await Promise.allSettled(
      photoKeys.map(async (key) => {
        await deleteFileFromS3(key);
      }),
    );
    cleanupResults.forEach((result) => {
      if (result.status === "rejected") {
        console.error("Failed to clean up submission photo:", result.reason);
      }
    });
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
  pvpHandling: "yes" | "no";
  pvpTargetTeam: string | null;
  pvpPoints: number | null;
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
