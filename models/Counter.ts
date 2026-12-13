import { models, model, Schema, type InferSchemaType, type Model } from "mongoose";

const counterSchema = new Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0 },
  },
  { strict: true },
);

export type CounterDoc = InferSchemaType<typeof counterSchema>;
export const Counter = ((models.Counter as Model<CounterDoc>) ?? model<CounterDoc>("Counter", counterSchema)) as Model<CounterDoc>;

export async function nextSeq(name: string): Promise<number> {
  const doc = await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { new: true, upsert: true }).lean();
  return doc?.seq ?? 1;
}
