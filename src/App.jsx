import React, { useState, useEffect, useCallback } from 'react';
import Navbar from './components/Navbar';
import LandingPage from './components/LandingPage';
import ExplorePage from './components/ExplorePage';
import CreateListingPage from './components/CreateListingPage';
import MyExchangesPage from './components/MyExchangesPage';
import ListingDetailsPage from './components/ListingDetailsPage';
import LoginPage from './components/LoginPage';
import ProfilePage from './components/ProfilePage';
import MatchesPage from './components/MatchesPage';
import Footer from './components/Footer';

import { INITIAL_LISTINGS, INITIAL_REQUESTS } from './data/dummyData';
import { supabase, isSupabaseConfigured } from './services/supabase';

const mapCloudListing = (item) => ({
  id: item.id,
  ownerId: item.user_id,
  studentName: item.user_name,
  studentAvatar: item.user_avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(item.user_name || 'Student')}&backgroundColor=D97757`,
  title: item.title,
  category: item.category,
  offer: item.offer || item.title,
  lookingFor: item.looking_for || (item.exchange_type === 'Give Away' ? 'Nothing (Free)' : ''),
  exchangeType: item.exchange_type || 'Exchange',
  type: item.type || 'item',
  description: item.description || '',
  condition: item.condition || 'Good',
  tags: item.tags || [],
  image: item.image_url || null,
  location: item.location || '',
  department: item.department || '',
  createdAt: item.created_at
});

const mapCloudRequest = (req) => ({
  id: req.id,
  listingId: req.listing_id,
  userListingId: req.user_listing_id,
  senderId: req.sender_id,
  receiverId: req.receiver_id,
  senderName: req.sender_name,
  senderAvatar: req.sender_avatar,
  receiverName: req.receiver_name,
  receiverAvatar: req.receiver_avatar,
  listingTitle: req.listing_title,
  listingOffer: req.listing_offer || '',
  userOffer: req.offered_item || '',
  offeredItem: req.offered_item || '',
  message: req.message || '',
  meetupLocation: req.meetup_location || '',
  matchPercentage: req.match_percentage ?? 0,
  matchReason: req.match_reason || '',
  status: req.status || 'Pending',
  createdAt: req.created_at,
  updatedAt: req.updated_at
});

const getPageFromPath = (path) => {
  const cleanPath = path.split('?')[0].split('#')[0];
  const p = cleanPath.replace(/^\/+|\/+$/g, '');
  if (p === 'explore') return 'explore';
  if (p === 'matches') return 'matches';
  if (p === 'create') return 'create';
  if (p === 'exchanges' || p === 'my-exchanges') return 'exchanges';
  if (p === 'profile') return 'profile';
  if (p === 'login') return 'login';
  if (p === 'details') return 'details';
  return 'landing';
};

const getPathFromPage = (page) => {
  if (page === 'landing') return '/';
  if (page === 'exchanges') return '/my-exchanges';
  return '/' + page;
};

const PROTECTED_PAGES = ['explore', 'matches', 'create', 'exchanges', 'profile', 'details'];

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const [toast, setToast] = useState(null);
  const [listings, setListings] = useState(INITIAL_LISTINGS);
  const [requests, setRequests] = useState(INITIAL_REQUESTS);
  const [selectedListingId, setSelectedListingId] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);

  const [currentPage, setCurrentPage] = useState(() => {
    const initialPage = getPageFromPath(window.location.pathname);
    return PROTECTED_PAGES.includes(initialPage) ? 'login' : initialPage;
  });

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Clean up legacy prototype keys so stale local data never leaks into production
  useEffect(() => {
    ['rexchange_user', 'rexchange_users', 'rexchange_current_session', 'profile', 'currentUser', 'matches'].forEach((k) => {
      if (localStorage.getItem(k)) {
        localStorage.removeItem(k);
      }
    });
  }, []);

  const navigate = useCallback((pageId) => {
    const targetPage = PROTECTED_PAGES.includes(pageId) && !currentUser ? 'login' : pageId;
    setCurrentPage(targetPage);
    const path = getPathFromPage(targetPage);
    if (window.location.pathname !== path) {
      window.history.pushState(null, '', path);
    }
  }, [currentUser]);

  const loadCloudListings = useCallback(async () => {
    if (!isSupabaseConfigured() || !supabase) return;
    try {
      const { data, error } = await supabase
        .from('listings')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Cloud listings fetch error:', error.message);
        return;
      }
      if (Array.isArray(data)) {
        setListings(data.map(mapCloudListing));
      }
    } catch (err) {
      console.warn('Cloud listings fetch error:', err.message);
    }
  }, []);

  const loadCloudRequests = useCallback(async (userId) => {
    if (!isSupabaseConfigured() || !supabase || !userId) {
      setRequests([]);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('exchange_requests')
        .select('*')
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Cloud exchange requests fetch error:', error.message);
        return;
      }
      if (Array.isArray(data)) {
        setRequests(data.map(mapCloudRequest));
      }
    } catch (err) {
      console.warn('Cloud exchange requests fetch error:', err.message);
    }
  }, []);

  // Supabase Auth session synchronization (supports refresh persistence, logout, and password recovery)
  useEffect(() => {
    if (!isSupabaseConfigured() || !supabase) return;

    const syncSession = async (session) => {
      if (!session?.user) {
        setCurrentUser(null);
        setRequests([]);
        return;
      }
      try {
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .maybeSingle();

        const syncedUser = {
          id: session.user.id,
          email: session.user.email,
          name: profile?.full_name || session.user.user_metadata?.full_name || session.user.email.split('@')[0],
          avatar: profile?.avatar_url || session.user.user_metadata?.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(session.user.id)}&backgroundColor=D97757`,
          offers: profile?.offers || session.user.user_metadata?.offers || '',
          lookingFor: profile?.looking_for || session.user.user_metadata?.looking_for || '',
          department: profile?.department || '',
          year: profile?.year || ''
        };

        setCurrentUser(syncedUser);
        await loadCloudRequests(syncedUser.id);
      } catch (err) {
        console.warn('Session sync error:', err.message);
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      syncSession(session);
      loadCloudListings();
    }).catch((err) => {
      console.warn('Supabase getSession error:', err.message);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryMode(true);
        setCurrentPage('login');
        if (window.location.pathname !== '/login') {
          window.history.pushState(null, '', '/login');
        }
        return;
      }
      if (event === 'SIGNED_OUT') {
        setCurrentUser(null);
        setRequests([]);
        setSelectedListingId(null);
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        syncSession(session);
      }
    });

    return () => {
      subscription?.unsubscribe();
    };
  }, [loadCloudListings, loadCloudRequests]);

  // Listen to browser forward/back buttons
  useEffect(() => {
    const handlePopState = () => {
      const page = getPageFromPath(window.location.pathname);
      setCurrentPage(PROTECTED_PAGES.includes(page) && !currentUser ? 'login' : page);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [currentUser]);

  const handleSelectListing = (listingId) => {
    setSelectedListingId(listingId);
    navigate('details');
  };

  const handleAddListing = async (newListingData) => {
    if (!isSupabaseConfigured() || !supabase || !currentUser?.id) {
      showToast('Please sign in with Supabase connected to publish listings.', 'error');
      return false;
    }

    try {
      const { data, error } = await supabase
        .from('listings')
        .insert([
          {
            user_id: currentUser.id,
            user_name: currentUser.name,
            user_avatar: currentUser.avatar,
            title: newListingData.title,
            category: newListingData.category,
            offer: newListingData.offer,
            looking_for: newListingData.lookingFor || (newListingData.exchangeType === 'Give Away' ? 'Nothing (Free)' : ''),
            exchange_type: newListingData.exchangeType || 'Exchange',
            type: newListingData.exchangeType === 'Skill Swap' ? 'skill' : 'item',
            description: newListingData.description || '',
            condition: newListingData.condition || 'Good',
            tags: newListingData.tags || [],
            image_url: newListingData.image || null,
            department: currentUser.department || '',
            location: newListingData.location || ''
          }
        ])
        .select()
        .single();

      if (error) {
        showToast(`Failed to publish listing: ${error.message}`, 'error');
        return false;
      }

      setListings((prev) => [mapCloudListing(data), ...prev]);
      showToast('Listing published successfully!', 'success');
      return true;
    } catch (err) {
      showToast(`Unable to publish listing: ${err.message}`, 'error');
      return false;
    }
  };

  const handleDeleteListing = async (listingId) => {
    if (!isSupabaseConfigured() || !supabase || !currentUser?.id) {
      showToast('Supabase authentication is required to delete listings.', 'error');
      return;
    }

    const { error } = await supabase
      .from('listings')
      .delete()
      .eq('id', listingId)
      .eq('user_id', currentUser.id);

    if (error) {
      showToast(`Failed to delete listing: ${error.message}`, 'error');
      return;
    }

    setListings((prev) => prev.filter((l) => l.id !== listingId));
    showToast('Listing deleted successfully!', 'success');
  };

  const handleRequestExchange = async (newRequestData) => {
    if (!isSupabaseConfigured() || !supabase || !currentUser?.id) {
      showToast('Please sign in with Supabase connected to send exchange requests.', 'error');
      return false;
    }

    try {
      const { data, error } = await supabase
        .from('exchange_requests')
        .insert([
          {
            listing_id: newRequestData.listingId,
            user_listing_id: newRequestData.userListingId && newRequestData.userListingId !== 'profile_sim'
              ? newRequestData.userListingId
              : null,
            sender_id: currentUser.id,
            receiver_id: newRequestData.receiverId,
            sender_name: currentUser.name,
            sender_avatar: currentUser.avatar,
            receiver_name: newRequestData.receiverName || newRequestData.fromUser || 'Campus Peer',
            receiver_avatar: newRequestData.receiverAvatar || newRequestData.fromUserAvatar || null,
            listing_title: newRequestData.listingTitle,
            listing_offer: newRequestData.listingOffer || '',
            offered_item: newRequestData.userOffer || newRequestData.offeredItem || '',
            message: newRequestData.message || '',
            meetup_location: newRequestData.meetupLocation || '',
            match_percentage: newRequestData.matchPercentage ?? 0,
            match_reason: newRequestData.matchReason || '',
            status: 'Pending'
          }
        ])
        .select()
        .single();

      if (error) {
        showToast(`Failed to send exchange request: ${error.message}`, 'error');
        return false;
      }

      setRequests((prev) => [mapCloudRequest(data), ...prev]);
      showToast('Exchange request sent!', 'success');
      return true;
    } catch (err) {
      showToast(`Unable to send exchange request: ${err.message}`, 'error');
      return false;
    }
  };

  const handleUpdateRequest = async (requestId, newStatus) => {
    if (!isSupabaseConfigured() || !supabase || !currentUser?.id) {
      showToast('Supabase authentication is required to update requests.', 'error');
      return;
    }

    const { error } = await supabase
      .from('exchange_requests')
      .update({ status: newStatus })
      .eq('id', requestId);

    if (error) {
      showToast(`Failed to update exchange: ${error.message}`, 'error');
      return;
    }

    setRequests((prev) =>
      prev.map((req) => (req.id === requestId ? { ...req, status: newStatus } : req))
    );

    if (newStatus === 'Accepted') {
      showToast('Exchange request accepted!', 'success');
    } else if (newStatus === 'Declined') {
      showToast('Exchange request declined.', 'info');
    } else if (newStatus === 'Completed') {
      showToast('Exchange marked as completed!', 'success');
    }
  };

  const handleLogin = async (user) => {
    setCurrentUser(user);
    setIsRecoveryMode(false);
    await Promise.all([loadCloudListings(), loadCloudRequests(user.id)]);
    showToast(`Logged in as ${user.name}`, 'success');
    setCurrentPage('explore');
    window.history.pushState(null, '', '/explore');
  };

  const handleLogout = async () => {
    if (isSupabaseConfigured() && supabase) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.warn('Supabase signOut error:', err.message);
      }
    }
    setCurrentUser(null);
    setRequests([]);
    setSelectedListingId(null);
    setSelectedCategory(null);
    showToast('Logged out successfully.', 'info');
    setCurrentPage('landing');
    window.history.pushState(null, '', '/');
  };

  const handleUpdateUser = async (updatedUser) => {
    if (!isSupabaseConfigured() || !supabase || !currentUser?.id) {
      showToast('Supabase authentication is required to update profile.', 'error');
      return false;
    }

    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: updatedUser.name,
        offers: updatedUser.offers || '',
        looking_for: updatedUser.lookingFor || '',
        department: updatedUser.department || '',
        year: updatedUser.year || ''
      })
      .eq('id', currentUser.id);

    if (error) {
      showToast(`Failed to save profile: ${error.message}`, 'error');
      return false;
    }

    setCurrentUser(updatedUser);
    setListings((prev) =>
      prev.map((l) => (l.ownerId === updatedUser.id ? { ...l, studentName: updatedUser.name, studentAvatar: updatedUser.avatar } : l))
    );
    return true;
  };

  const renderActivePage = () => {
    switch (currentPage) {
      case 'landing':
        return (
          <LandingPage
            setCurrentPage={navigate}
            setSelectedCategory={setSelectedCategory}
            currentUser={currentUser}
          />
        );
      case 'explore':
        return (
          <ExplorePage
            listings={listings}
            requests={requests}
            currentUser={currentUser}
            onSelectListing={handleSelectListing}
            initialCategory={selectedCategory}
            clearInitialCategory={() => setSelectedCategory(null)}
            setCurrentPage={navigate}
          />
        );
      case 'matches':
        return (
          <MatchesPage
            listings={listings}
            currentUser={currentUser}
            requests={requests}
            onRequestExchange={handleRequestExchange}
            setCurrentPage={navigate}
            onSelectListing={handleSelectListing}
          />
        );
      case 'create':
        return (
          <CreateListingPage
            onAddListing={handleAddListing}
            setCurrentPage={navigate}
          />
        );
      case 'exchanges': {
        const userExchanges = requests.filter(
          (r) => r.senderId === currentUser?.id || r.receiverId === currentUser?.id
        );
        return (
          <MyExchangesPage
            requests={userExchanges}
            onUpdateRequest={handleUpdateRequest}
            setCurrentPage={navigate}
            currentUser={currentUser}
          />
        );
      }
      case 'login':
        return (
          <LoginPage
            onLogin={handleLogin}
            isRecoveryMode={isRecoveryMode}
            onRecoveryComplete={() => {
              setIsRecoveryMode(false);
              navigate(currentUser ? 'explore' : 'login');
            }}
          />
        );
      case 'profile':
        return (
          <ProfilePage
            currentUser={currentUser}
            onUpdateUser={handleUpdateUser}
            listings={listings}
            onDeleteListing={handleDeleteListing}
            requests={requests}
            setCurrentPage={navigate}
            onSelectListing={handleSelectListing}
            showToast={showToast}
          />
        );
      case 'details': {
        const selectedListing = listings.find((l) => l.id === selectedListingId);
        return (
          <ListingDetailsPage
            listing={selectedListing}
            allListings={listings}
            onSelectListing={handleSelectListing}
            onBack={() => navigate('explore')}
            onRequestExchange={handleRequestExchange}
            existingRequests={requests}
            onRequestExchangeRedirect={() => navigate('exchanges')}
            currentUser={currentUser}
            onDeleteListing={handleDeleteListing}
          />
        );
      }
      default:
        return (
          <LandingPage
            setCurrentPage={navigate}
            setSelectedCategory={setSelectedCategory}
            currentUser={currentUser}
          />
        );
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-transparent text-charcoal selection:bg-terracotta/20">
      <Navbar
        currentPage={currentPage}
        setCurrentPage={navigate}
        currentUser={currentUser}
        onLogout={handleLogout}
      />

      <main className="flex-grow">
        {renderActivePage()}
      </main>

      <Footer
        setCurrentPage={navigate}
        setSelectedCategory={setSelectedCategory}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-55 flex items-center gap-2.5 px-4.5 py-3 bg-charcoal border border-charcoal/80 text-white rounded-xl shadow-premium animate-fade-in font-sans text-xs sm:text-sm font-semibold max-w-sm">
          <div className={`w-2 h-2 rounded-full ${toast.type === 'success' ? 'bg-forest-green' : toast.type === 'error' ? 'bg-rose-500' : 'bg-warm-amber'}`} />
          <span>{toast.message}</span>
          <button
            onClick={() => setToast(null)}
            className="ml-3 hover:text-muted-gray text-white/50 cursor-pointer transition-colors"
            aria-label="Close notification"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
