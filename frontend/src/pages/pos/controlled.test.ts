import { expect, test } from "vitest";
import { missingFields, requiredFields, schedulesIn } from "./controlled";

const empty = { name: "", idNumber: "", phone: "", prescription: "", doctor: "" };
const controlled = (controlled_schedule: string | null) => ({ is_controlled: true, controlled_schedule });

test("each schedule asks for what the law needs", () => {
  expect(requiredFields(["schedule_1"])).toEqual(["name", "idNumber", "prescription", "doctor"]);
  expect(requiredFields(["schedule_2"])).toEqual(["name", "idNumber", "prescription"]);
  expect(requiredFields(["schedule_3"])).toEqual(["name", "prescription"]);
  expect(requiredFields(["unscheduled_controlled"])).toEqual(["name"]);
  expect(requiredFields([])).toEqual([]);
});

test("requirements of several schedules apply together", () => {
  const schedules = schedulesIn([controlled(null), controlled("schedule_3"), controlled("schedule_2"), { is_controlled: false, controlled_schedule: "schedule_1" }]);
  expect(schedules).toEqual(["schedule_2", "schedule_3", "unscheduled_controlled"]);
  expect(requiredFields(schedules)).toEqual(["name", "idNumber", "prescription"]);
});

test("spaces do not count and a customer replaces only the name", () => {
  expect(missingFields(["schedule_1"], { ...empty, idNumber: "  ", doctor: "Dr. A" }, true)).toEqual(["idNumber", "prescription"]);
  expect(missingFields(["unscheduled_controlled"], empty, false)).toEqual(["name"]);
});
