"use client";

import { ReactionButton } from "@/components/reaction-button";
import { setLike } from "@/features/likes/actions";

type Props = { eventId: string; isLiked: boolean; count: number; isLoggedIn: boolean };

export function LikeButton({ isLiked, ...props }: Props) {
  return (
    <ReactionButton
      {...props}
      label="いいね"
      iconPath="M12 20.5C5 15.6 2.8 12.2 2.8 8.9a4.7 4.7 0 0 1 9.2-1.6 4.7 4.7 0 0 1 9.2 1.6c0 3.3-2.2 6.7-9.2 11.6Z"
      pressedStyle="aria-pressed:border-[#b4235a] aria-pressed:bg-[#fde8ef] aria-pressed:text-[#b4235a] aria-pressed:[&_svg]:fill-current"
      isOn={isLiked}
      action={setLike}
    />
  );
}
