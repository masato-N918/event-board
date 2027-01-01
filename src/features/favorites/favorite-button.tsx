"use client";

import { ReactionButton } from "@/components/reaction-button";
import { setFavorite } from "@/features/favorites/actions";

type Props = { eventId: string; isFavorite: boolean; isLoggedIn: boolean };

export function FavoriteButton({ isFavorite, ...props }: Props) {
  return (
    <ReactionButton
      {...props}
      label="お気に入り"
      iconPath="M12 2.8l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.3l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8Z"
      pressedStyle="aria-pressed:border-[#b87a00] aria-pressed:bg-[#fff1c9] aria-pressed:text-community aria-pressed:[&_svg]:fill-[#f2a900]"
      isOn={isFavorite}
      action={setFavorite}
    />
  );
}
