/** Import / Export support for plans (Task 3: §10 Future). */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createPlanFromJson } from './PlanModel.js';
import { isValidPlan } from './PlanValidator.js';

const EXPORT_FILE_NAME = 'aiclerk-export.json';

/** Export the current plan and checkpoint to a JSON file in the given directory. */
export async function exportPlan(plan: any, checkpoint: any, outputDir: string): Promise<string> {
  if (!plan || !plan.id) {
    throw new Error('Cannot export: no active plan (missing id).');
  }

  const data = JSON.stringify({ plan: plan.toJSON(), checkpoint }, null, 2);
  const filePath = path.join(path.resolve(outputDir), EXPORT_FILE_NAME);
  fs.writeFileSync(filePath, data, 'utf-8');
  return filePath;
}

/** Import a previously exported plan from a JSON file. */
export async function importPlan(filePath: string): Promise<{ imported: any }> {
  const raw = fs.readFileSync(path.resolve(filePath), 'utf-8');
  const data = JSON.parse(raw);

  // Validate the plan structure before deserialization.
  const valid = isValidPlan(data.plan as Record<string, unknown>);
  if (!valid) {
    throw new Error('Import failed: invalid plan structure — missing id or steps with wrong type/status.');
  }

  try {
    const plan = createPlanFromJson(JSON.stringify(data.plan));
    return { imported: plan };
  } catch (err: any) {
    throw new Error(`Import failed during deserialization: ${err.message}`);
  }
}


