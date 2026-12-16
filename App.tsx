import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, sendEmailVerification, signOut, type User as FirebaseUser } from 'firebase/auth';
import { Ban, MailCheck, PauseCircle, RefreshCw } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { AuthScreen } from './components/AuthScreen';
import { AdminDashboardView } from './components/AdminDashboardView';
import { CommunitiesView } from './components/CommunitiesView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FeedView } from './components/FeedView';
import { FriendsView } from './components/FriendsView';
import { MarketplaceView } from './components/MarketplaceView';
import { MessagesView } from './components/MessagesView';
import { MonetizationHubView } from './components/MonetizationHubView';
import { NotificationsView } from './components/NotificationsView';
import { ProfileView } from './components/ProfileView';
import { ReportModal, type ReportTarget } from './components/ReportModal';
import { VideosView } from './components/VideosView';
import { auth, OWNER_EMAIL } from './firebase';
import {
  ensureConversation,
  ensureUserAccountRecords,
  isFirebaseUserVerified,
  listActiveProfiles,
  listCommunities,
  subscribeFeedPosts,
  subscribeMyConversations,
  subscribeMyFriendships,
  subscribeMyNotifications,
} from './services/peoplehubService';
import type {
  Community,
  Conversation,
  Friendship,
  NavTab,
  NotificationItem,
  PostItem,
  PrivateAccountInfo,
  PublicProfile,
} from './types/peoplehub';

function PeopleHubApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [verifiedReady, setVerifiedReady] = useState(false);

  const pendingMetaRef = useRef<{ displayName?: string; handle?: string; referredBy?: string }>({});

  const [currentUser, setCurrentUser] = useState<PublicProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<PrivateAccountInfo | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('feed');
  const [viewedProfileId, setViewedProfileId] = useState<string>('');
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [posts, setPosts] = useState<PostItem[]>([]);
  const [allUsers, setAllUsers] = useState<PublicProfile[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [toastMessage, setToastMessage] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setVerifiedReady(false);
        setCurrentUser(null);
        setPrivateInfo(null);
        setIsAdmin(false);
        return;
      }

      const verified = isFirebaseUserVerified(user);
      setVerifiedReady(verified);
      if (!verified) {
        return;
      }

      setProfileLoading(true);
      try {
        const result = await ensureUserAccountRecords(user, pendingMetaRef.current);
        pendingMetaRef.current = {};
        setCurrentUser(result.profile);
        setPrivateInfo(result.privateInfo);
        setIsAdmin(result.isAdmin);
        setViewedProfileId(result.profile.uid);
      } finally {
        setProfileLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  // Load & subscribe to PeopleHub social state only when authenticated + active
  useEffect(() => {
    if (!authReady || !verifiedReady || !currentUser) return;
    if (currentUser.accountStatus === 'banned') return;

    const uid = currentUser.uid;
    const unsubPosts = subscribeFeedPosts(setPosts);
    const unsubFriends = subscribeMyFriendships(uid, setFriendships);
    const unsubConvos = subscribeMyConversations(uid, setConversations);
    const unsubNotifs = subscribeMyNotifications(uid, setNotifications);

    void listActiveProfiles().then(setAllUsers);
    void listCommunities().then(setCommunities);

    return () => {
      unsubPosts();
      unsubFriends();
      unsubConvos();
      unsubNotifs();
    };
  }, [authReady, verifiedReady, currentUser?.uid, currentUser?.accountStatus]);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3200);
  }

  async function handleRefreshVerification() {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    setFirebaseUser(refreshed);
    const verified = isFirebaseUserVerified(refreshed);
    setVerifiedReady(verified);
    if (verified) {
      setProfileLoading(true);
      try {
        const result = await ensureUserAccountRecords(refreshed, pendingMetaRef.current);
        pendingMetaRef.current = {};
        setCurrentUser(result.profile);
        setPrivateInfo(result.privateInfo);
        setIsAdmin(result.isAdmin);
        setViewedProfileId(result.profile.uid);
      } finally {
        setProfileLoading(false);
      }
    } else {
      showToast('Email is not verified yet. Please click the link sent to your inbox.');
    }
  }

  async function handleResendVerification() {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    setVerificationSent(true);
  }

  async function handleSignOut() {
    await signOut(auth);
    setActiveTab('feed');
  }

  function handleOpenProfile(uid: string) {
    setViewedProfileId(uid);
    setActiveTab('profile');
  }

  async function handleStartMessage(peer: PublicProfile) {
    if (!currentUser) return;
    const conv = await ensureConversation(currentUser, peer);
    setActiveConversationId(conv.id);
    setActiveTab('messages');
  }

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-full border-2 border-purple-900 border-t-teal-500 animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">Loading PeopleHub...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <AuthScreen
        onPendingProfileMeta={(meta) => {
          pendingMetaRef.current = meta;
        }}
      />
    );
  }

  if (!verifiedReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-7 text-center shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-900 flex items-center justify-center mx-auto mb-4">
            <MailCheck className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-bold text-slate-900">Verify your email</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            We sent a verification link to <strong>{firebaseUser.email}</strong>. Verify your email address to protect your PeopleHub account and unlock posting and messaging.
          </p>
          {verificationSent && (
            <p className="mt-3 text-xs font-medium text-teal-700">
              Verification email re-sent. Check your inbox and spam folder.
            </p>
          )}
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleRefreshVerification}
              className="min-h-[44px] px-4 rounded-xl bg-purple-900 hover:bg-purple-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              I&apos;ve Verified — Continue
            </button>
            <button
              type="button"
              onClick={handleResendVerification}
              className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Resend Verification Email
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="text-xs text-slate-500 hover:text-slate-800 pt-2 cursor-pointer"
            >
              Use another account
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return null;
  }

  // Banned / Suspended Gate
  if (currentUser.accountStatus === 'banned' && !isAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-rose-200 rounded-2xl p-7 text-center">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
            <Ban className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-bold text-slate-900">Account Permanently Banned</h2>
          <p className="mt-2 text-sm text-slate-600">
            {currentUser.suspensionReason || 'Your account has been permanently suspended for violating PeopleHub community standards.'}
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-6 min-h-[42px] px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const isOwner =
    currentUser.role === 'owner' ||
    Boolean(firebaseUser.emailVerified && firebaseUser.email === OWNER_EMAIL);

  const unreadNotifications = notifications.filter((n) => !n.isRead).length;
  const pendingRequestsCount = friendships.filter(
    (f) => f.status === 'pending' && f.recipientId === currentUser.uid,
  ).length;
  const suggestedMembers = allUsers.filter((u) => u.uid !== currentUser.uid);

  return (
    <AppShell
      currentUser={currentUser}
      isAdmin={isAdmin}
      activeTab={activeTab}
      onSelectTab={(tab) => {
        if (tab === 'profile') setViewedProfileId(currentUser.uid);
        setActiveTab(tab);
      }}
      unreadNotifications={unreadNotifications}
      pendingRequestsCount={pendingRequestsCount}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onSignOut={handleSignOut}
    >
      {currentUser.accountStatus === 'suspended' && !isAdmin && (
        <div className="mb-5 p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-sm text-amber-900">
          <PauseCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Your account is currently suspended</p>
            <p className="text-xs text-amber-800 mt-0.5">
              {currentUser.suspensionReason || 'Posting, messaging, and marketplace actions are paused until an administrator reactivates your account.'}
            </p>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="mb-4 p-3.5 rounded-xl bg-purple-950 text-white text-sm font-medium">
          {toastMessage}
        </div>
      )}

      {activeTab === 'feed' && (
        <FeedView
          currentUser={currentUser}
          isOwner={isOwner}
          posts={posts}
          communities={communities}
          suggestedMembers={suggestedMembers}
          searchQuery={searchQuery}
          onOpenProfile={handleOpenProfile}
          onNavigateTab={setActiveTab}
          onReportTarget={setReportTarget}
        />
      )}

      {activeTab === 'friends' && (
        <FriendsView
          currentUser={currentUser}
          allUsers={allUsers}
          friendships={friendships}
          searchQuery={searchQuery}
          onOpenProfile={handleOpenProfile}
          onStartMessage={handleStartMessage}
        />
      )}

      {activeTab === 'messages' && (
        <MessagesView
          currentUser={currentUser}
          allUsers={allUsers}
          conversations={conversations}
          activeConversationId={activeConversationId}
          onSelectConversation={setActiveConversationId}
        />
      )}

      {activeTab === 'videos' && (
        <VideosView
          currentUser={currentUser}
          searchQuery={searchQuery}
          onOpenProfile={handleOpenProfile}
          onReportTarget={setReportTarget}
        />
      )}

      {activeTab === 'communities' && (
        <CommunitiesView
          currentUser={currentUser}
          communities={communities}
          posts={posts}
          searchQuery={searchQuery}
          onRefreshCommunities={async () => {
            const refreshed = await listCommunities();
            setCommunities(refreshed);
          }}
          onOpenProfile={handleOpenProfile}
        />
      )}

      {activeTab === 'marketplace' && (
        <MarketplaceView
          currentUser={currentUser}
          allUsers={allUsers}
          searchQuery={searchQuery}
          onStartMessage={handleStartMessage}
          onReportTarget={setReportTarget}
        />
      )}

      {activeTab === 'notifications' && (
        <NotificationsView notifications={notifications} onNavigateTab={setActiveTab} />
      )}

      {activeTab === 'profile' && (
        <ProfileView
          currentUser={currentUser}
          privateInfo={privateInfo}
          viewedUserId={viewedProfileId || currentUser.uid}
          allUsers={allUsers}
          posts={posts}
          friendships={friendships}
          onStartMessage={handleStartMessage}
          onProfileUpdated={(updated) => setCurrentUser(updated)}
          onReportTarget={setReportTarget}
        />
      )}

      {activeTab === 'ecosystem' && <MonetizationHubView currentUser={currentUser} />}

      {activeTab === 'admin' && isAdmin && (
        <AdminDashboardView
          currentUser={currentUser}
          currentUserEmail={firebaseUser.email || privateInfo?.email || ''}
          isOwner={isOwner}
        />
      )}

      <ReportModal
        currentUser={currentUser}
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmitted={() => showToast('Report submitted for administrator review.')}
      />
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PeopleHubApp />
    </ErrorBoundary>
  );
}
