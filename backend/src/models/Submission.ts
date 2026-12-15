import { Schema, model } from "mongoose";

import type { InferSchemaType } from "mongoose";

const submissionSchema = new Schema(
  {
    photoKeys: {
      type: [String],
      validate: [(val: string[]) => val.length > 0, "At least one photo key is required."],
    },
    eventName: {
      type: String,
      required: true,
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    location: {
      type: String,
      required: true,
    },
    pointAllocation: [
      {
        team: {
          type: Schema.Types.ObjectId,
          ref: "Team",
          required: true,
        },
        points: {
          type: Number,
          required: true,
          default: 0,
        },
        _id: false,
      },
    ],
    tags: [
      {
        photoIndex: {
          type: Number,
          required: true,
          min: 0,
        },
        member: {
          type: Schema.Types.ObjectId,
          ref: "Member",
          required: true,
        },
        x: {
          type: Number,
          required: true,
          min: 0,
          max: 100,
        },
        y: {
          type: Number,
          required: true,
          min: 0,
          max: 100,
        },
        _id: false,
      },
    ],
    pvpHandling: {
      type: String,
      enum: ["yes", "no"],
      default: "no",
      required: true,
    },
    pvpTargetTeam: {
      type: Schema.Types.ObjectId,
      ref: "Team",
      required(this: { pvpHandling?: string }) {
        return this.pvpHandling === "yes";
      },
      validate: {
        validator(this: { pvpHandling?: string }, value: unknown) {
          if (this.pvpHandling === "no") {
            return value == null;
          }
          return true;
        },
        message: "pvpTargetTeam must not be set when pvpHandling is no.",
      },
    },
    pvpPoints: {
      type: Number,
      min: 0,
      required(this: { pvpHandling?: string }) {
        return this.pvpHandling === "yes";
      },
      validate: {
        validator(this: { pvpHandling?: string }, value: unknown) {
          if (this.pvpHandling === "no") {
            return value == null;
          }
          return typeof value === "number" && Number.isFinite(value) && value >= 0;
        },
        message: "pvpPoints must not be set when pvpHandling is no.",
      },
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      required: true,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    member: {
      type: Schema.Types.ObjectId,
      ref: "Member",
      required: true,
    },
  },
  { timestamps: true },
);

export type Submission = InferSchemaType<typeof submissionSchema>;

export default model<Submission>("Submission", submissionSchema);
