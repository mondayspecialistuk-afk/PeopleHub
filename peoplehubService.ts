import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, OWNER_EMAIL } from '../firebase';
import type {
  AdCampaignDraft,
  AdObjective,
  ReferralProfile,
  WalletAccount,
} from '../types/monetization';
import {
  VALIDATION_LIMITS,
  type AccountStatus,
  type AdminActionType,
  type AdminGrant,
  type AdminLogEntry,
  type Community,
  type Conversation,
  type DirectMessage,
  type Friendship,
  type ListingCondition,
  type MarketplaceListing,
  type ModerationReport,
  type NavTab,
  type NotificationItem,
  type NotificationType,
  type PostComment,
  type PostItem,
  type PrivateAccountInfo,
  type PublicProfile,
  type ReportTargetType,
  type UserRole,
  type VideoItem,
} from '../types/peoplehub';
import { BRAND_ASSETS, generateOrderedId, getPairId, sanitizeHandle } from '../utils/media';

function clip(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function isFirebaseUserVerified(user: FirebaseUser | null): boolean {
  if (!user) return false;
  return Boolean(user.emailVerified || (user.phoneNumber && user.phoneNumber.length > 0));
}

export async function checkIsAdminRecord(uid: string, email?: string | null, emailVerified?: boolean): Promise<boolean> {
  if (emailVerified && email === OWNER_EMAIL) return true;
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureUserAccountRecords(
  firebaseUser: FirebaseUser,
  overrides?: { displayName?: string; handle?: string; referredBy?: string },
): Promise<{ profile: PublicProfile; privateInfo: PrivateAccountInfo; isAdmin: boolean }> {
  const uid = firebaseUser.uid;
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;
  const isOwnerEmail = Boolean(firebaseUser.emailVerified && firebaseUser.email === OWNER_EMAIL);

  let existingProfile: PublicProfile | null = null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      existingProfile = snap.data() as PublicProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!existingProfile) {
    const rawName =
      overrides?.displayName ||
      firebaseUser.displayName ||
      (firebaseUser.email ? firebaseUser.email.split('@')[0] : '') ||
      (firebaseUser.phoneNumber ? `Member ${firebaseUser.phoneNumber.slice(-4)}` : 'PeopleHub Member');
    const displayName = clip(rawName, VALIDATION_LIMITS.displayNameMax) || 'PeopleHub Member';
    const handle = sanitizeHandle(overrides?.handle || displayName);
    const initialRole: UserRole = isOwnerEmail ? 'owner' : 'user';

    const newProfilePayload = {
      uid,
      displayName,
      handle,
      bio: '',
      location: '',
      avatarUrl: clip(firebaseUser.photoURL || '', VALIDATION_LIMITS.avatarUrlMax),
      coverUrl: BRAND_ASSETS.heroCover,
      role: initialRole,
      accountStatus: 'active' as AccountStatus,
      suspensionReason: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'users', uid), newProfilePayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }

    const snap = await getDoc(doc(db, 'users', uid));
    existingProfile = snap.data() as PublicProfile;
  }

  let privateInfo: PrivateAccountInfo | null = null;
  try {
    const pSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    if (pSnap.exists()) {
      privateInfo = pSnap.data() as PrivateAccountInfo;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, privatePath);
  }

  if (!privateInfo) {
    const providerId = firebaseUser.providerData[0]?.providerId || (firebaseUser.phoneNumber ? 'phone' : 'password');
    const referralCode = `PH${uid.slice(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, 'X')}`;
    const privatePayload = {
      uid,
      email: clip(firebaseUser.email || '', 150),
      phone: clip(firebaseUser.phoneNumber || '', 40),
      authProvider: clip(providerId, 40),
      referralCode,
      referredBy: clip(overrides?.referredBy || '', 64),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'users', uid, 'private', 'info'), privatePayload);
      const saved = await getDoc(doc(db, 'users', uid, 'private', 'info'));
      privateInfo = saved.data() as PrivateAccountInfo;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, privatePath);
    }
  }

  // Ensure owner grant doc exists if owner logs in
  let isAdmin = existingProfile.role === 'owner' || existingProfile.role === 'admin';
  if (isOwnerEmail) {
    isAdmin = true;
    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      if (!adminSnap.exists()) {
        await setDoc(doc(db, 'admins', uid), {
          uid,
          email: clip(firebaseUser.email || '', 150),
          displayName: existingProfile.displayName,
          role: 'owner',
          grantedBy: uid,
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `admins/${uid}`);
    }
  } else {
    isAdmin = await checkIsAdminRecord(uid, firebaseUser.email, firebaseUser.emailVerified);
  }

  return { profile: existingProfile, privateInfo, isAdmin };
}

export async function updateOwnProfile(
  uid: string,
  updates: {
    displayName: string;
    handle: string;
    bio: string;
    location: string;
    avatarUrl: string;
    coverUrl: string;
  },
): Promise<void> {
  const path = `users/${uid}`;
  const cleanHandle = sanitizeHandle(updates.handle);
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clip(updates.displayName, VALIDATION_LIMITS.displayNameMax) || 'PeopleHub Member',
      handle: cleanHandle,
      bio: clip(updates.bio, VALIDATION_LIMITS.bioMax),
      location: clip(updates.location, VALIDATION_LIMITS.locationMax),
      avatarUrl: clip(updates.avatarUrl, VALIDATION_LIMITS.avatarUrlMax),
      coverUrl: clip(updates.coverUrl, VALIDATION_LIMITS.coverUrlMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listActiveProfiles(maxItems = 80): Promise<PublicProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), where('accountStatus', '==', 'active'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PublicProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getUserProfile(uid: string): Promise<PublicProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as PublicProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// --- Posts, Likes & Comments ---
export function subscribeFeedPosts(
  onData: (posts: PostItem[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'posts';
  const q = query(collection(db, 'posts'), where('status', '==', 'published'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as PostItem);
      items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function createPost(
  author: PublicProfile,
  payload: { content: string; imageUrl?: string; groupId?: string; groupName?: string },
): Promise<void> {
  const content = clip(payload.content, VALIDATION_LIMITS.postContentMax);
  if (!content) throw new Error('Post content cannot be empty.');
  const postId = generateOrderedId('post');
  const path = `posts/${postId}`;
  try {
    await setDoc(doc(db, 'posts', postId), {
      id: postId,
      authorId: author.uid,
      authorName: clip(author.displayName, VALIDATION_LIMITS.displayNameMax),
      authorHandle: clip(author.handle, VALIDATION_LIMITS.handleMax),
      authorAvatar: clip(author.avatarUrl, VALIDATION_LIMITS.avatarUrlMax),
      content,
      imageUrl: clip(payload.imageUrl || '', VALIDATION_LIMITS.mediaUrlMax),
      groupId: clip(payload.groupId || '', 128),
      groupName: clip(payload.groupName || '', 80),
      likesCount: 0,
      commentsCount: 0,
      status: 'published',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function togglePostLike(post: PostItem, actor: PublicProfile): Promise<boolean> {
  const likeRef = doc(db, 'posts', post.id, 'likes', actor.uid);
  const postRef = doc(db, 'posts', post.id);
  const path = `posts/${post.id}/likes/${actor.uid}`;
  try {
    const existingLike = await getDoc(likeRef);
    const batch = writeBatch(db);
    if (existingLike.exists()) {
      batch.delete(likeRef);
      batch.update(postRef, {
        likesCount: Math.max(0, post.likesCount - 1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return false;
    } else {
      batch.set(likeRef, {
        userId: actor.uid,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, {
        likesCount: post.likesCount + 1,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      if (post.authorId !== actor.uid) {
        await createNotification({
          recipientId: post.authorId,
          actor,
          type: 'like',
          title: `${actor.displayName} liked your post`,
          body: clip(post.content, 100),
          targetTab: 'feed',
        });
      }
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkUserLikedPost(postId: string, uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'posts', postId, 'likes', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function listPostComments(postId: string): Promise<PostComment[]> {
  const path = `posts/${postId}/comments`;
  try {
    const q = query(collection(db, 'posts', postId, 'comments'), where('postId', '==', postId), limit(50));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as PostComment);
    list.sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addPostComment(post: PostItem, actor: PublicProfile, rawText: string): Promise<void> {
  const content = clip(rawText, VALIDATION_LIMITS.commentContentMax);
  if (!content) throw new Error('Comment cannot be empty.');
  const commentId = generateOrderedId('cmt');
  const path = `posts/${post.id}/comments/${commentId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'posts', post.id, 'comments', commentId), {
      id: commentId,
      postId: post.id,
      authorId: actor.uid,
      authorName: clip(actor.displayName, VALIDATION_LIMITS.displayNameMax),
      authorAvatar: clip(actor.avatarUrl, VALIDATION_LIMITS.avatarUrlMax),
      content,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'posts', post.id), {
      commentsCount: post.commentsCount + 1,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    if (post.authorId !== actor.uid) {
      await createNotification({
        recipientId: post.authorId,
        actor,
        type: 'comment',
        title: `${actor.displayName} commented on your post`,
        body: clip(content, 120),
        targetTab: 'feed',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteOwnPost(postId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Friendships ---
export function subscribeMyFriendships(
  uid: string,
  onData: (items: Friendship[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'friendships';
  const q = query(collection(db, 'friendships'), where('participants', 'array-contains', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as Friendship));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function sendFriendRequest(actor: PublicProfile, target: PublicProfile): Promise<void> {
  const friendshipId = getPairId(actor.uid, target.uid);
  const path = `friendships/${friendshipId}`;
  const participants: [string, string] = actor.uid < target.uid ? [actor.uid, target.uid] : [target.uid, actor.uid];
  try {
    await setDoc(doc(db, 'friendships', friendshipId), {
      id: friendshipId,
      requesterId: actor.uid,
      recipientId: target.uid,
      participants,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      recipientId: target.uid,
      actor,
      type: 'friend_request',
      title: `${actor.displayName} sent you a friend request`,
      body: `@${actor.handle} wants to connect on PeopleHub.`,
      targetTab: 'friends',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function respondToFriendRequest(
  friendship: Friendship,
  actor: PublicProfile,
  decision: 'accepted' | 'declined',
): Promise<void> {
  const path = `friendships/${friendship.id}`;
  try {
    await updateDoc(doc(db, 'friendships', friendship.id), {
      status: decision,
      updatedAt: serverTimestamp(),
    });
    if (decision === 'accepted') {
      await createNotification({
        recipientId: friendship.requesterId,
        actor,
        type: 'friend_accept',
        title: `${actor.displayName} accepted your friend request`,
        body: 'You are now connected on PeopleHub.',
        targetTab: 'friends',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeFriendship(friendshipId: string): Promise<void> {
  const path = `friendships/${friendshipId}`;
  try {
    await deleteDoc(doc(db, 'friendships', friendshipId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Private Messaging ---
export function subscribeMyConversations(
  uid: string,
  onData: (conversations: Conversation[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'conversations';
  const q = query(collection(db, 'conversations'), where('participants', 'array-contains', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as Conversation);
      items.sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function ensureConversation(actor: PublicProfile, peer: PublicProfile): Promise<Conversation> {
  const conversationId = getPairId(actor.uid, peer.uid);
  const path = `conversations/${conversationId}`;
  const [first, second] = actor.uid < peer.uid ? [actor, peer] : [peer, actor];
  try {
    const existing = await getDoc(doc(db, 'conversations', conversationId));
    if (existing.exists()) {
      return existing.data() as Conversation;
    }
    await setDoc(doc(db, 'conversations', conversationId), {
      id: conversationId,
      participants: [first.uid, second.uid],
      participantA: first.uid,
      participantB: second.uid,
      participantAName: clip(first.displayName, VALIDATION_LIMITS.displayNameMax),
      participantBName: clip(second.displayName, VALIDATION_LIMITS.displayNameMax),
      lastMessage: '',
      lastSenderId: '',
      updatedAt: serverTimestamp(),
    });
    const created = await getDoc(doc(db, 'conversations', conversationId));
    return created.data() as Conversation;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeConversationMessages(
  conversationId: string,
  onData: (messages: DirectMessage[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `conversations/${conversationId}/messages`;
  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    where('conversationId', '==', conversationId),
    limit(100),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as DirectMessage);
      items.sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function sendDirectMessage(
  conversation: Conversation,
  sender: PublicProfile,
  rawText: string,
): Promise<void> {
  const text = clip(rawText, VALIDATION_LIMITS.messageTextMax);
  if (!text) throw new Error('Message cannot be empty.');
  const messageId = generateOrderedId('msg');
  const path = `conversations/${conversation.id}/messages/${messageId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'conversations', conversation.id, 'messages', messageId), {
      id: messageId,
      conversationId: conversation.id,
      senderId: sender.uid,
      senderName: clip(sender.displayName, VALIDATION_LIMITS.displayNameMax),
      text,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'conversations', conversation.id), {
      lastMessage: clip(text, 300),
      lastSenderId: sender.uid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const recipientId = conversation.participants.find((id) => id !== sender.uid);
    if (recipientId) {
      await createNotification({
        recipientId,
        actor: sender,
        type: 'message',
        title: `New message from ${sender.displayName}`,
        body: clip(text, 120),
        targetTab: 'messages',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- Videos ---
export async function listVideos(): Promise<VideoItem[]> {
  const path = 'videos';
  try {
    const q = query(collection(db, 'videos'), where('status', '==', 'published'), limit(50));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as VideoItem);
    list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createVideo(
  author: PublicProfile,
  payload: { title: string; description: string; videoUrl: string; thumbnailUrl?: string; category: string },
): Promise<void> {
  const videoId = generateOrderedId('vid');
  const path = `videos/${videoId}`;
  try {
    await setDoc(doc(db, 'videos', videoId), {
      id: videoId,
      authorId: author.uid,
      authorName: clip(author.displayName, VALIDATION_LIMITS.displayNameMax),
      authorAvatar: clip(author.avatarUrl, VALIDATION_LIMITS.avatarUrlMax),
      title: clip(payload.title, VALIDATION_LIMITS.videoTitleMax),
      description: clip(payload.description, VALIDATION_LIMITS.videoDescMax),
      videoUrl: clip(payload.videoUrl, VALIDATION_LIMITS.videoUrlMax),
      thumbnailUrl: clip(payload.thumbnailUrl || BRAND_ASSETS.videoStudio, VALIDATION_LIMITS.mediaUrlMax),
      category: clip(payload.category || 'Community', 40),
      viewsCount: 0,
      likesCount: 0,
      status: 'published',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function incrementVideoView(video: VideoItem): Promise<void> {
  const path = `videos/${video.id}`;
  try {
    await updateDoc(doc(db, 'videos', video.id), {
      viewsCount: video.viewsCount + 1,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal view increment
  }
}

export async function toggleVideoLike(video: VideoItem, actor: PublicProfile): Promise<boolean> {
  const likeRef = doc(db, 'videos', video.id, 'likes', actor.uid);
  const videoRef = doc(db, 'videos', video.id);
  const path = `videos/${video.id}/likes/${actor.uid}`;
  try {
    const existingLike = await getDoc(likeRef);
    const batch = writeBatch(db);
    if (existingLike.exists()) {
      batch.delete(likeRef);
      batch.update(videoRef, {
        likesCount: Math.max(0, video.likesCount - 1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return false;
    } else {
      batch.set(likeRef, { userId: actor.uid, createdAt: serverTimestamp() });
      batch.update(videoRef, {
        likesCount: video.likesCount + 1,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Groups & Public Pages ---
export async function listCommunities(): Promise<Community[]> {
  const path = 'communities';
  try {
    const q = query(collection(db, 'communities'), where('kind', 'in', ['group', 'page']), limit(60));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as Community);
    items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCommunity(
  owner: PublicProfile,
  payload: { kind: 'group' | 'page'; name: string; description: string; category: string; coverUrl?: string },
): Promise<void> {
  const communityId = generateOrderedId(payload.kind === 'group' ? 'grp' : 'pg');
  const path = `communities/${communityId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'communities', communityId), {
      id: communityId,
      kind: payload.kind,
      name: clip(payload.name, VALIDATION_LIMITS.communityNameMax),
      description: clip(payload.description, VALIDATION_LIMITS.communityDescMax),
      category: clip(payload.category || 'General', 40),
      coverUrl: clip(payload.coverUrl || BRAND_ASSETS.groupDesign, VALIDATION_LIMITS.mediaUrlMax),
      ownerId: owner.uid,
      ownerName: clip(owner.displayName, VALIDATION_LIMITS.displayNameMax),
      membersCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'communities', communityId, 'members', owner.uid), {
      userId: owner.uid,
      displayName: clip(owner.displayName, VALIDATION_LIMITS.displayNameMax),
      role: 'owner',
      joinedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function checkCommunityMembership(communityId: string, uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'communities', communityId, 'members', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function toggleCommunityMembership(community: Community, actor: PublicProfile): Promise<boolean> {
  const memberRef = doc(db, 'communities', community.id, 'members', actor.uid);
  const communityRef = doc(db, 'communities', community.id);
  const path = `communities/${community.id}/members/${actor.uid}`;
  try {
    const existingMember = await getDoc(memberRef);
    const batch = writeBatch(db);
    if (existingMember.exists()) {
      batch.delete(memberRef);
      batch.update(communityRef, {
        membersCount: Math.max(0, community.membersCount - 1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return false;
    } else {
      batch.set(memberRef, {
        userId: actor.uid,
        displayName: clip(actor.displayName, VALIDATION_LIMITS.displayNameMax),
        role: 'member',
        joinedAt: serverTimestamp(),
      });
      batch.update(communityRef, {
        membersCount: community.membersCount + 1,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Marketplace ---
export async function listMarketplaceItems(): Promise<MarketplaceListing[]> {
  const path = 'marketplace';
  try {
    const q = query(collection(db, 'marketplace'), where('status', 'in', ['available', 'sold']), limit(60));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as MarketplaceListing);
    items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMarketplaceListing(
  seller: PublicProfile,
  payload: {
    title: string;
    description: string;
    price: number;
    category: string;
    condition: ListingCondition;
    location: string;
    imageUrl?: string;
  },
): Promise<void> {
  const listingId = generateOrderedId('mkt');
  const path = `marketplace/${listingId}`;
  try {
    await setDoc(doc(db, 'marketplace', listingId), {
      id: listingId,
      sellerId: seller.uid,
      sellerName: clip(seller.displayName, VALIDATION_LIMITS.displayNameMax),
      sellerAvatar: clip(seller.avatarUrl, VALIDATION_LIMITS.avatarUrlMax),
      title: clip(payload.title, VALIDATION_LIMITS.listingTitleMax),
      description: clip(payload.description, VALIDATION_LIMITS.listingDescMax),
      price: Math.max(0, Number(payload.price) || 0),
      currency: 'USD',
      category: clip(payload.category || 'General', 40),
      condition: payload.condition,
      location: clip(payload.location || 'Local', VALIDATION_LIMITS.locationMax),
      imageUrl: clip(payload.imageUrl || BRAND_ASSETS.headphones, VALIDATION_LIMITS.mediaUrlMax),
      status: 'available',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markListingSold(listingId: string): Promise<void> {
  const path = `marketplace/${listingId}`;
  try {
    await updateDoc(doc(db, 'marketplace', listingId), {
      status: 'sold',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Notifications ---
export async function createNotification(payload: {
  recipientId: string;
  actor: PublicProfile;
  type: NotificationType;
  title: string;
  body: string;
  targetTab: NavTab;
}): Promise<void> {
  const notificationId = generateOrderedId('ntf');
  const path = `notifications/${notificationId}`;
  try {
    await setDoc(doc(db, 'notifications', notificationId), {
      id: notificationId,
      recipientId: payload.recipientId,
      actorId: payload.actor.uid,
      actorName: clip(payload.actor.displayName, VALIDATION_LIMITS.displayNameMax),
      type: payload.type,
      title: clip(payload.title, 120),
      body: clip(payload.body, 300),
      targetTab: payload.targetTab,
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeMyNotifications(
  uid: string,
  onData: (items: NotificationItem[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'notifications';
  const q = query(collection(db, 'notifications'), where('recipientId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as NotificationItem);
      items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Moderation & Reports ---
export async function submitReport(
  reporter: PublicProfile,
  payload: { targetType: ReportTargetType; targetId: string; targetSummary: string; reason: string },
): Promise<void> {
  const reportId = generateOrderedId('rpt');
  const path = `reports/${reportId}`;
  try {
    await setDoc(doc(db, 'reports', reportId), {
      id: reportId,
      reporterId: reporter.uid,
      reporterName: clip(reporter.displayName, VALIDATION_LIMITS.displayNameMax),
      targetType: payload.targetType,
      targetId: clip(payload.targetId, 128),
      targetSummary: clip(payload.targetSummary, 200),
      reason: clip(payload.reason, VALIDATION_LIMITS.reportReasonMax),
      status: 'open',
      reviewedBy: '',
      resolutionNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- Admin Dashboard Operations ---
export async function adminFetchAllUsers(): Promise<
  Array<{ profile: PublicProfile; privateInfo: PrivateAccountInfo | null }>
> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    const profiles = snap.docs.map((d) => d.data() as PublicProfile);
    const enriched = await Promise.all(
      profiles.map(async (profile) => {
        try {
          const pSnap = await getDoc(doc(db, 'users', profile.uid, 'private', 'info'));
          return {
            profile,
            privateInfo: pSnap.exists() ? (pSnap.data() as PrivateAccountInfo) : null,
          };
        } catch {
          return { profile, privateInfo: null };
        }
      }),
    );
    enriched.sort((a, b) => (b.profile.createdAt?.toMillis?.() ?? 0) - (a.profile.createdAt?.toMillis?.() ?? 0));
    return enriched;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminFetchReports(): Promise<ModerationReport[]> {
  const path = 'reports';
  try {
    const snap = await getDocs(query(collection(db, 'reports'), limit(100)));
    const items = snap.docs.map((d) => d.data() as ModerationReport);
    items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminFetchAuditLogs(): Promise<AdminLogEntry[]> {
  const path = 'adminLogs';
  try {
    const snap = await getDocs(query(collection(db, 'adminLogs'), limit(100)));
    const items = snap.docs.map((d) => d.data() as AdminLogEntry);
    items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminFetchGrants(): Promise<AdminGrant[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
    return snap.docs.map((d) => d.data() as AdminGrant);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

async function recordAdminLog(
  actor: PublicProfile,
  actorEmail: string,
  action: AdminActionType,
  targetType: string,
  targetId: string,
  targetLabel: string,
  reason: string,
): Promise<void> {
  const logId = generateOrderedId('log');
  const path = `adminLogs/${logId}`;
  try {
    await setDoc(doc(db, 'adminLogs', logId), {
      id: logId,
      actorId: actor.uid,
      actorName: clip(actor.displayName, VALIDATION_LIMITS.displayNameMax),
      actorEmail: clip(actorEmail, 150),
      action,
      targetType: clip(targetType, 40),
      targetId: clip(targetId, 128),
      targetLabel: clip(targetLabel, 120),
      reason: clip(reason || 'Administrative moderation', VALIDATION_LIMITS.adminReasonMax),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminUpdateUserStatus(
  actor: PublicProfile,
  actorEmail: string,
  targetUser: PublicProfile,
  nextStatus: AccountStatus,
  reason: string,
): Promise<void> {
  const path = `users/${targetUser.uid}`;
  const actionMap: Record<AccountStatus, AdminActionType> = {
    suspended: 'suspend_user',
    active: 'reactivate_user',
    banned: 'ban_user',
  };
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), {
      accountStatus: nextStatus,
      suspensionReason: nextStatus === 'active' ? '' : clip(reason, 300),
      updatedAt: serverTimestamp(),
    });
    await recordAdminLog(
      actor,
      actorEmail,
      actionMap[nextStatus],
      'user',
      targetUser.uid,
      `${targetUser.displayName} (@${targetUser.handle})`,
      reason,
    );
    await createNotification({
      recipientId: targetUser.uid,
      actor,
      type: 'admin_notice',
      title:
        nextStatus === 'active'
          ? 'Your account has been reactivated'
          : `Account status updated to ${nextStatus}`,
      body: clip(reason || 'Action logged by PeopleHub moderation.', 250),
      targetTab: 'notifications',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSetRoleGrant(
  owner: PublicProfile,
  ownerEmail: string,
  targetUser: PublicProfile,
  targetEmail: string,
  grantAdmin: boolean,
  reason: string,
): Promise<void> {
  const adminPath = `admins/${targetUser.uid}`;
  try {
    if (grantAdmin) {
      await setDoc(doc(db, 'admins', targetUser.uid), {
        uid: targetUser.uid,
        email: clip(targetEmail, 150),
        displayName: clip(targetUser.displayName, VALIDATION_LIMITS.displayNameMax),
        role: 'admin',
        grantedBy: owner.uid,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: 'admin',
        updatedAt: serverTimestamp(),
      });
      await recordAdminLog(
        owner,
        ownerEmail,
        'grant_admin',
        'user',
        targetUser.uid,
        targetUser.displayName,
        reason || 'Granted administrator privileges',
      );
    } else {
      await deleteDoc(doc(db, 'admins', targetUser.uid));
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: 'user',
        updatedAt: serverTimestamp(),
      });
      await recordAdminLog(
        owner,
        ownerEmail,
        'revoke_admin',
        'user',
        targetUser.uid,
        targetUser.displayName,
        reason || 'Revoked administrator privileges',
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, adminPath);
  }
}

export async function adminHandleReport(
  actor: PublicProfile,
  actorEmail: string,
  report: ModerationReport,
  decision: 'resolved' | 'dismissed',
  removeTargetContent: boolean,
  note: string,
): Promise<void> {
  const path = `reports/${report.id}`;
  try {
    if (removeTargetContent && decision === 'resolved') {
      if (report.targetType === 'post') {
        await updateDoc(doc(db, 'posts', report.targetId), {
          status: 'removed',
          updatedAt: serverTimestamp(),
        });
        await recordAdminLog(
          actor,
          actorEmail,
          'remove_post',
          'post',
          report.targetId,
          report.targetSummary,
          note || report.reason,
        );
      } else if (report.targetType === 'video') {
        await updateDoc(doc(db, 'videos', report.targetId), {
          status: 'removed',
          updatedAt: serverTimestamp(),
        });
        await recordAdminLog(
          actor,
          actorEmail,
          'remove_video',
          'video',
          report.targetId,
          report.targetSummary,
          note || report.reason,
        );
      } else if (report.targetType === 'listing') {
        await updateDoc(doc(db, 'marketplace', report.targetId), {
          status: 'removed',
          updatedAt: serverTimestamp(),
        });
        await recordAdminLog(
          actor,
          actorEmail,
          'remove_listing',
          'listing',
          report.targetId,
          report.targetSummary,
          note || report.reason,
        );
      }
    }

    await updateDoc(doc(db, 'reports', report.id), {
      status: decision,
      reviewedBy: actor.uid,
      resolutionNote: clip(note || `Marked ${decision}`, 300),
      updatedAt: serverTimestamp(),
    });

    await recordAdminLog(
      actor,
      actorEmail,
      decision === 'resolved' ? 'resolve_report' : 'dismiss_report',
      report.targetType,
      report.targetId,
      report.targetSummary,
      note || report.reason,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Future Monetization Architecture (Zero Fake Earnings) ---
export async function getOrInitializeWalletShell(uid: string): Promise<WalletAccount> {
  const path = `wallets/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'wallets', uid));
    if (snap.exists()) return snap.data() as WalletAccount;
    await setDoc(doc(db, 'wallets', uid), {
      userId: uid,
      status: 'not_activated',
      currency: 'USD',
      availableCents: 0,
      pendingCents: 0,
      payoutMethodConfigured: false,
      updatedAt: serverTimestamp(),
    });
    const created = await getDoc(doc(db, 'wallets', uid));
    return created.data() as WalletAccount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getOrInitializeReferralProfile(uid: string): Promise<ReferralProfile> {
  const path = `referralProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'referralProfiles', uid));
    if (snap.exists()) return snap.data() as ReferralProfile;
    const code = `PH_${uid.slice(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, 'X')}`;
    await setDoc(doc(db, 'referralProfiles', uid), {
      userId: uid,
      code,
      invitedCount: 0,
      status: 'program_pending',
      createdAt: serverTimestamp(),
    });
    const created = await getDoc(doc(db, 'referralProfiles', uid));
    return created.data() as ReferralProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listMyAdCampaignDrafts(uid: string): Promise<AdCampaignDraft[]> {
  const path = 'adCampaigns';
  try {
    const q = query(collection(db, 'adCampaigns'), where('advertiserId', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AdCampaignDraft);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAdCampaignDraft(
  uid: string,
  payload: { title: string; objective: AdObjective; budgetCents: number },
): Promise<void> {
  const campaignId = generateOrderedId('ad');
  const path = `adCampaigns/${campaignId}`;
  try {
    await setDoc(doc(db, 'adCampaigns', campaignId), {
      id: campaignId,
      advertiserId: uid,
      title: clip(payload.title, 120),
      objective: payload.objective,
      budgetCents: Math.max(0, Math.round(payload.budgetCents)),
      status: 'draft',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function seedOwnerStarterShowcase(owner: PublicProfile): Promise<void> {
  const batch = writeBatch(db);

  const postId = generateOrderedId('post');
  batch.set(doc(db, 'posts', postId), {
    id: postId,
    authorId: owner.uid,
    authorName: owner.displayName,
    authorHandle: owner.handle,
    authorAvatar: owner.avatarUrl,
    content:
      'Welcome to PeopleHub! Share updates, connect with friends, explore groups and public pages, watch creator videos, or browse the community marketplace.',
    imageUrl: BRAND_ASSETS.heroCover,
    groupId: '',
    groupName: '',
    likesCount: 0,
    commentsCount: 0,
    status: 'published',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const groupId = generateOrderedId('grp');
  batch.set(doc(db, 'communities', groupId), {
    id: groupId,
    kind: 'group',
    name: 'Product & Design Builders',
    description: 'A welcoming space for builders, designers, and founders sharing weekly progress.',
    category: 'Design & Tech',
    coverUrl: BRAND_ASSETS.groupDesign,
    ownerId: owner.uid,
    ownerName: owner.displayName,
    membersCount: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'communities', groupId, 'members', owner.uid), {
    userId: owner.uid,
    displayName: owner.displayName,
    role: 'owner',
    joinedAt: serverTimestamp(),
  });

  const listingId = generateOrderedId('mkt');
  batch.set(doc(db, 'marketplace', listingId), {
    id: listingId,
    sellerId: owner.uid,
    sellerName: owner.displayName,
    sellerAvatar: owner.avatarUrl,
    title: 'Studio Wireless Headphones',
    description: 'Matte slate over-ear studio headphones in like-new condition with carry case.',
    price: 145,
    currency: 'USD',
    category: 'Electronics',
    condition: 'Like New',
    location: owner.location || 'Community Hub',
    imageUrl: BRAND_ASSETS.headphones,
    status: 'available',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const listingId2 = generateOrderedId('mkt');
  batch.set(doc(db, 'marketplace', listingId2), {
    id: listingId2,
    sellerId: owner.uid,
    sellerName: owner.displayName,
    sellerAvatar: owner.avatarUrl,
    title: 'Compact Mirrorless Camera Kit',
    description: 'Clean mirrorless camera body with prime lens and woven strap, lightly used.',
    price: 620,
    currency: 'USD',
    category: 'Photography',
    condition: 'Good',
    location: owner.location || 'Community Hub',
    imageUrl: BRAND_ASSETS.camera,
    status: 'available',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'starter_showcase');
  }
}
