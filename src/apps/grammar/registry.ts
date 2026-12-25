import type { AnyActivity } from "./types";
import { ing } from "./activities/ing";

/** 과제로 낼 수 있는 문법 활동. 새 활동은 activities/<key>/를 만들고 여기에 한 줄 */
export const ACTIVITIES: AnyActivity[] = [ing as unknown as AnyActivity];
export const activityOf = (key: string) => ACTIVITIES.find((a) => a.key === key);
