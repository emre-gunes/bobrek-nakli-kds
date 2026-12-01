import { readJsonFile, writeJsonFile } from "./persistence";
import type { DonorOrder, Method, Weights } from "./engine";

export type Scenario = {
  id: string;
  userId: string;
  name: string;
  method: Method;
  weights: Weights;
  strictTier: boolean;
  donorOrder: DonorOrder;
  summary: Record<string, number>;
  createdAt: string;
  updatedAt: string;
};

export type Activity = {
  id: string;
  userId: string;
  action: string;
  details: Record<string, string | number | boolean | null>;
  createdAt: string;
};

export function getScenarios(userId: string) {
  return readJsonFile<Scenario[]>("scenarios.json", []).filter((x) => x.userId === userId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function putScenario(scenario: Scenario) {
  const all = readJsonFile<Scenario[]>("scenarios.json", []);
  const i = all.findIndex((x) => x.id === scenario.id && x.userId === scenario.userId);
  if (i >= 0) all[i] = scenario; else all.push(scenario);
  writeJsonFile("scenarios.json", all);
}

export function removeScenario(userId: string, id: string) {
  const all = readJsonFile<Scenario[]>("scenarios.json", []);
  writeJsonFile("scenarios.json", all.filter((x) => x.userId !== userId || x.id !== id));
}

export function addActivity(userId: string, action: string, details: Activity["details"] = {}) {
  const all = readJsonFile<Activity[]>("activity.json", []);
  all.push({ id: crypto.randomUUID(), userId, action, details, createdAt: new Date().toISOString() });
  writeJsonFile("activity.json", all.slice(-5000));
}

export function getActivity(userId: string) {
  return readJsonFile<Activity[]>("activity.json", []).filter((x) => x.userId === userId).slice(-300).reverse();
}
