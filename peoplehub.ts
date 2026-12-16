import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'owner' | 'admin' | 'user';
export type AccountStatus = 'active' | 'suspended' | 'banned';
export type NavTab =
  | 'feed'
  | 'friends'
  | 'messages'
  | 'videos'
  | 'communities'
  | 'marketplace'
  | 'notifications'
  | 'profile'
  | 'ecosystem'
  | 'admin';

/**
 * Verbatim validation limits synchronized with firebase-blueprint.json and firestore.rules
 */
export const VALIDATION_LIMITS = {
  idPattern: /^[a-zA-Z0-9_\-]+$/,
  handlePattern: /^[a-zA-Z0-9_.]+$/,
  referralCodePattern: /^[A-Z0-9_\-]+$/,
  displayNameMax: 80,
  handleMin: 2,
  handleMax: 40,
  bioMax: 320,
  locationMax: 80,
  avatarUrlMax: 65000,
  coverUrlMax: 65000,
  postContentMax: 2000,
  commentContentMax: 600,
  mediaUrlMax: 150000,
  videoUrlMax: 1000,
  videoTitleMax: 120,
  videoDescMax: 1000,
  communityNameMax: 80,
  communityDescMax: 600,
  listingTitleMax: 100,
  listingDescMax: 1000,
  messageTextMax: 1500,
  reportReasonMax: 400,
  adminReasonMax: 400,
} as const;

export interface PublicProfile {
  uid: string;
  displayName: string;
  handle: string;
  bio: string;
  location: string;
  avatarUrl: string;
  coverUrl: string;
  role: UserRole;
  accountStatus: AccountStatus;
  suspensionReason: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PrivateAccountInfo {
  uid: string;
  email: string;
  phone: string;
  authProvider: string;
  referralCode: string;
  referredBy: string;
  updatedAt?: Timestamp;
}

export interface AdminGrant {
  uid: string;
  email: string;
  displayName: string;
  role: 'owner' | 'admin';
  grantedBy: string;
  createdAt?: Timestamp;
}

export interface PostItem {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  content: string;
  imageUrl: string;
  groupId: string;
  groupName: string;
  likesCount: number;
  commentsCount: number;
  status: 'published' | 'removed';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  content: string;
  createdAt?: Timestamp;
}

export interface Friendship {
  id: string;
  requesterId: string;
  recipientId: string;
  participants: [string, string];
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Conversation {
  id: string;
  participants: [string, string];
  participantA: string;
  participantB: string;
  participantAName: string;
  participantBName: string;
  lastMessage: string;
  lastSenderId: string;
  updatedAt?: Timestamp;
}

export interface DirectMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt?: Timestamp;
}

export interface VideoItem {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  title: string;
  description: string;
  videoUrl: string;
  thumbnailUrl: string;
  category: string;
  viewsCount: number;
  likesCount: number;
  status: 'published' | 'removed';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Community {
  id: string;
  kind: 'group' | 'page';
  name: string;
  description: string;
  category: string;
  coverUrl: string;
  ownerId: string;
  ownerName: string;
  membersCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ListingCondition = 'New' | 'Like New' | 'Good' | 'Fair';

export interface MarketplaceListing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerAvatar: string;
  title: string;
  description: string;
  price: number;
  currency: string;
  category: string;
  condition: ListingCondition;
  location: string;
  imageUrl: string;
  status: 'available' | 'sold' | 'removed';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type NotificationType =
  | 'friend_request'
  | 'friend_accept'
  | 'like'
  | 'comment'
  | 'message'
  | 'admin_notice';

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId: string;
  actorName: string;
  type: NotificationType;
  title: string;
  body: string;
  targetTab: NavTab;
  isRead: boolean;
  createdAt?: Timestamp;
}

export type ReportTargetType = 'post' | 'user' | 'video' | 'listing';

export interface ModerationReport {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: ReportTargetType;
  targetId: string;
  targetSummary: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  reviewedBy: string;
  resolutionNote: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type AdminActionType =
  | 'suspend_user'
  | 'reactivate_user'
  | 'ban_user'
  | 'remove_post'
  | 'remove_video'
  | 'remove_listing'
  | 'resolve_report'
  | 'dismiss_report'
  | 'grant_admin'
  | 'revoke_admin';

export interface AdminLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorEmail: string;
  action: AdminActionType;
  targetType: string;
  targetId: string;
  targetLabel: string;
  reason: string;
  createdAt?: Timestamp;
}
