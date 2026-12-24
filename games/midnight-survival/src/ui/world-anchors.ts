// Camera-projected positions from art/kaykit/render_world.py. Percentages in the 16:9 set.
export const WORLD_CHOICES = {"gifts":[[22.848,70.832],[33.709,70.832],[44.57,70.832],[55.43,70.832],[66.291,70.832],[77.152,70.832]],"chalices":[[22.848,70.832],[33.709,70.832],[44.57,70.832],[55.43,70.832],[66.291,70.832],[77.152,70.832]],"greed":[[21.692,65.335],[33.015,65.335],[44.338,65.335],[55.662,65.335],[66.985,65.335],[78.308,65.335],[24.772,75.138],[37.386,75.138],[50.0,75.138],[62.614,75.138],[75.228,75.138]]} as const;
export type WorldRoom = keyof typeof WORLD_CHOICES;
export function isWorldRoom(name: string): name is WorldRoom { return Object.hasOwn(WORLD_CHOICES,name); }
