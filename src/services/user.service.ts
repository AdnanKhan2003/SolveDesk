import { userRepository, UserRow } from "@/repositories/user.repository";

export interface UpdateUserProfileInput {
  name: string;
  targetExam?: string;
  targetScore?: string;
}

export interface UserProfileRecord {
  id: string;
  name: string;
  email: string;
  role: string;
  targetExam?: string | null;
  targetScore?: string | null;
}

function mapUserRow(u: UserRow): UserProfileRecord {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role || "user",
    targetExam: u.targetExam,
    targetScore: u.targetScore,
  };
}

/**
 * Business service for user profile management
 */
export async function updateUserProfileService(
  userId: string,
  input: UpdateUserProfileInput
): Promise<UserProfileRecord | null> {
  const updated = await userRepository.updateProfile(userId, {
    name: input.name.trim(),
    targetExam: input.targetExam?.trim(),
    targetScore: input.targetScore?.trim(),
  });

  if (!updated) {
    return null;
  }

  return mapUserRow(updated);
}

/**
 * Retrieves user profile by ID
 */
export async function getUserProfileService(
  userId: string
): Promise<UserProfileRecord | null> {
  const user = await userRepository.findById(userId);
  return user ? mapUserRow(user) : null;
}
