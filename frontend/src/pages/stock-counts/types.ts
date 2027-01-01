import type { Medicine } from "../../types";

export type PackageUnit = NonNullable<Medicine["package_units"]>[number] & { id: string };
