import { UserRole, UserStatus } from "@prisma/client"

export interface IUser {
  id?: string
  name: string
  email: string
  profileImage?: string | null
  phoneNumber?: string | null
  role?: UserRole
  status?: UserStatus
  isVerified?: boolean
}
