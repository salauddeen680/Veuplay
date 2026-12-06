"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Film,
  Inbox,
  Ticket,
  Loader2,
  IndianRupee,
  ShieldAlert,
  FolderOpen,
} from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useMovies } from "@/lib/hooks";
import { db, isFirebaseConfigured } from "@/lib/firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  getDocs,
} from "firebase/firestore";
import AdminMoviesTab from "@/components/AdminMoviesTab";
import AdminOrdersTab from "@/components/AdminOrdersTab";
import AdminSettingsTab from "@/components/AdminSettingsTab";


export default function AdminPage() {
  const { user, isAdmin, loading } = useAuth();
  const { movies } = useMovies();
  const router = useRouter();
  const adminAuthorized = isAdmin;

  const [pendingCount, setPendingCount] = useState(0);
  const [approvedRevenue, setApprovedRevenue] = useState(0);
  const [activePassCount, setActivePassCount] = useState(0);
  const [statsLoading, setStatsLoading] = useState(true);

  // Guard: redirect unauthorized
  useEffect(() => {
    if (!loading && (!user || !adminAuthorized)) {
      router.replace("/");
    }
  }, [loading, user, adminAuthorized, router]);

  // Analytics snapshot
  useEffect(() => {
    if (!isFirebaseConfigured || !db || !user || !adminAuthorized) {
      setStatsLoading(false);
      return;
    }

    const unsubPending = onSnapshot(
      query(collection(db, "orders"), where("status", "==", "pending")),
      (snap) => setPendingCount(snap.size),
      (err) => console.warn(err.message)
    );

    let unsubPasses = null;
    (async () => {
      try {
        const approvedSnap = await getDocs(
          query(collection(db, "orders"), where("status", "==", "approved"))
        );
        const revenue = approvedSnap.docs.reduce(
          (sum, d) => sum + (d.data().amount || 0),
          0
        );
        setApprovedRevenue(revenue);
      } catch (err) {
        console.warn("Revenue query error:", err.message);
      }

      unsubPasses = onSnapshot(
        query(collection(db, "watchPasses"), where("status", "==", "active")),
        (snap) => {
          setActivePassCount(snap.size);
          setStatsLoading(false);
        },
        (err) => {
          console.warn(err.message);
          setStatsLoading(false);
        }
      );
    })();

    return () => {
      unsubPending();
      if (unsubPasses) unsubPasses();
    };
  }, [user, adminAuthorized]);

  if (loading || !user) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-[#E50914]" />
      </div>
    );
  }

  // Unauthorized view
  if (!adminAuthorized) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4">
        <ShieldAlert className="h-12 w-12 text-[#F59E0B]" />
        <h1 className="text-2xl font-bold text-white">Admin Access Only</h1>
        <p className="text-sm text-zinc-400 max-w-sm">
          This area is restricted. Sign in with the admin email to manage VeuPlay.
        </p>
      </div>
    );
  }

  const activeMovieCount = movies.filter((m) => m.status === "active").length;

  const stats = [
    { label: "Pending Orders", value: pendingCount, icon: Inbox, color: "text-amber-400" },
    { label: "Active Movies", value: activeMovieCount, icon: FolderOpen, color: "text-sky-400" },
    { label: "Approved Revenue", value: `₹${approvedRevenue}`, icon: IndianRupee, color: "text-emerald-400" },
    { label: "Active Passes", value: activePassCount, icon: Ticket, color: "text-[#F59E0B]" },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-20">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-white mb-6">Admin Panel</h1>

      {/* Analytics strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-white/10 bg-[#12121c] p-4">
            <s.icon className={`h-5 w-5 ${s.color} mb-2`} />
            <p className="text-2xl font-extrabold text-white">
              {statsLoading ? "—" : s.value}
            </p>
            <p className="text-[11px] text-zinc-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      <Tabs defaultValue="movies">
        <TabsList className="bg-white/5 border border-white/10 w-full justify-start overflow-x-auto rounded-xl">
          <TabsTrigger value="movies" className="data-[state=active]:bg-[#E50914] data-[state=active]:text-white text-zinc-400 gap-1.5">
            <Film className="h-4 w-4" /> Movies
          </TabsTrigger>
          <TabsTrigger value="orders" className="data-[state=active]:bg-[#E50914] data-[state=active]:text-white text-zinc-400 gap-1.5">
            <Inbox className="h-4 w-4" /> Pending Payments
            {pendingCount > 0 && (
              <span className="rounded-full bg-red-500 text-white text-[10px] font-bold px-1.5 min-w-[18px]">
                {pendingCount}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="settings" className="data-[state=active]:bg-[#E50914] data-[state=active]:text-white text-zinc-400 gap-1.5">
            <Ticket className="h-4 w-4" /> Passes & Settings
          </TabsTrigger>
        </TabsList>

        <TabsContent value="movies" className="mt-6">
          <AdminMoviesTab movies={movies} />
        </TabsContent>
        <TabsContent value="orders" className="mt-6">
          <AdminOrdersTab />
        </TabsContent>
        <TabsContent value="settings" className="mt-6">
          <AdminSettingsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
