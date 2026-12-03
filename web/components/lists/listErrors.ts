// Chinese for the list API's error messages. The API answers in English; the most common ones are mapped here,
// anything else is shown as the API sent it.

import type { ListError } from "@/lib/wicket/list-types.ts";

const EXACT: Record<string, string> = {
  "This list link isn't valid. Check you copied all of it.": "这个名单链接无效，请检查是否完整复制。",
  "This list has closed.": "这份名单已截止。",
  "That ticket isn't valid.": "这张入场券无效。",
  "A handle can be up to 15 letters, numbers, dots or underscores.": "用户名最多 15 个字符，只能包含字母、数字、点或下划线。",
  "The closing time isn't a valid time.": "截止时间无效。",
  "Set the closing time at least a minute from now.": "截止时间至少要在一分钟之后。",
  "A draw needs a closing time.": "开奖需要设置截止时间。",
  "That's a lot of lists. Try again in a minute.": "创建得太频繁了，请一分钟后再试。",
};

const BY_CODE: Partial<Record<ListError["code"], string>> = {
  "bad-list": EXACT["This list link isn't valid. Check you copied all of it."],
  closed: EXACT["This list has closed."],
  "slow-down": "操作太频繁，请稍后再试。",
  unavailable: "BNB Chain 暂时没有响应，正在重试。",
};

export function listErrorZh(e: { error: string; code?: string }): string {
  if (EXACT[e.error]) return EXACT[e.error];
  const days = e.error.match(/^Lists can stay open for (\d+) days at most\.$/);
  if (days) return `名单最多只能开放 ${days[1]} 天。`;
  const win = e.error.match(/^Pick between (\d+) and (\d+) winners\.$/);
  if (win) return `中奖人数请在 ${win[1]} 到 ${win[2]} 之间。`;
  return (e.code && BY_CODE[e.code as ListError["code"]]) || e.error;
}
