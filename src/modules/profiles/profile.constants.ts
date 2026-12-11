export const AVATAR_COLOURS = [
  'slate',
  'red',
  'orange',
  'amber',
  'emerald',
  'teal',
  'blue',
  'indigo',
  'violet',
  'pink',
] as const;

export const PROFILE_SELECT = {
  id: true,
  displayName: true,
  avatarColour: true,
  fullName: true,
  email: true,
  phone: true,
  emailVerifiedAt: true,
  createdAt: true,
} as const;

export const PUBLIC_PROFILE_SELECT = {
  id: true,
  displayName: true,
  avatarColour: true,
} as const;
