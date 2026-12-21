import { useState } from "react";

import { useServerRead } from "@/infrastructure/supabase/use-server-read";
import { useT } from "@/shared/hooks/use-t";

import {
  banCommenter,
  listReportedComments,
  moderateComment,
} from "../data/story-moderation-rpc";
import {
  banUntil,
  withAuthorBan,
  withoutComment,
  type BanDuration,
  type ModerationAction,
  type ReportedComment,
} from "../domain/story-moderation";
import { useStoryRun } from "./use-story-run";

const DONE_KEYS = {
  keep: "admin.stories.comments.kept",
  hide: "admin.stories.comments.hidden",
  delete: "admin.stories.comments.deleted",
} as const satisfies Record<ModerationAction, string>;

type Ban = string | "forever" | null;

export function useCommentModeration() {
  const t = useT();
  const read = useServerRead(listReportedComments, "the comment reports");
  const [decided, setDecided] = useState<readonly string[]>([]);
  const [bans, setBans] = useState<Readonly<Record<string, Ban>>>({});
  const { busy, run } = useStoryRun(() => undefined);

  let items: ReportedComment[] =
    read.state.status === "ready" ? read.state.value : [];
  for (const id of decided) items = withoutComment(items, id);
  for (const [authorId, until] of Object.entries(bans))
    items = withAuthorBan(items, authorId, until);

  const decide = async (
    item: ReportedComment,
    action: ModerationAction,
    reason: string | null,
  ): Promise<boolean> => {
    const done = await run(
      (client) => moderateComment(client, item.id, action, reason),
      t(DONE_KEYS[action]),
    );
    if (done) setDecided((ids) => [...ids, item.id]);
    return done;
  };

  const ban = async (
    authorId: string,
    duration: BanDuration | null,
    reason: string | null,
  ): Promise<boolean> => {
    const until = duration === null ? null : banUntil(duration, new Date());
    const done = await run(
      (client) => banCommenter(client, authorId, until, reason),
      t(
        duration === null
          ? "admin.stories.comments.unbanned"
          : "admin.stories.comments.banned",
      ),
    );
    if (done)
      setBans((all) => ({
        ...all,
        [authorId]: until === "infinity" ? "forever" : until,
      }));
    return done;
  };

  const reload = () => {
    setDecided([]);
    setBans({});
    read.reload();
  };

  return { status: read.state.status, items, busy, decide, ban, reload };
}

export type CommentModeration = ReturnType<typeof useCommentModeration>;
