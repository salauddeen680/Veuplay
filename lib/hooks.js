"use client";

import { useState, useEffect } from "react";
import {
  doc,
  onSnapshot,
  collection,
  query,
  where,
  orderBy,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";
import { useAuth } from "./AuthContext";

export function useMovies() {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      setMovies([]);
      setLoading(false);
      return;
    }
    const q = query(
      collection(db, "movies"),
      where("status", "==", "active"),
      orderBy("createdAt", "desc")
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMovies(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      (err) => {
        console.warn("useMovies error:", err.message);
        setMovies([]);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  return { movies, loading };
}

export function useMyPasses() {
  const { user } = useAuth();
  const [passes, setPasses] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !db || !user) {
      setPasses([]);
      setOrders([]);
      setLoading(false);
      return;
    }
    const q = query(
      collection(db, "watchPasses"),
      where("userId", "==", user.uid)
    );
    const unsubP = onSnapshot(
      q,
      (snap) => {
        setPasses(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      (err) => {
        console.warn("useMyPasses error:", err.message);
        setLoading(false);
      }
    );
    const qO = query(
      collection(db, "orders"),
      where("userId", "==", user.uid),
      orderBy("createdAt", "desc")
    );
    const unsubO = onSnapshot(
      qO,
      (snap) => {
        setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => console.warn("useMyPasses orders error:", err.message)
    );
    return () => {
      unsubP();
      unsubO();
    };
  }, [user?.uid]);

  return { passes, orders, loading };
}

export function usePaymentSettings() {
  const [settings, setSettings] = useState({
    qrImageUrl: "/paytm-qr.png",
    upiId: "",
    merchantName: "VeuPlay Ticket9",
    supportWhatsApp: "",
  });

  useEffect(() => {
    if (!isFirebaseConfigured || !db) return;
    const unsub = onSnapshot(
      doc(db, "settings", "payment"),
      (snap) => {
        if (snap.exists()) {
          setSettings((prev) => ({ ...prev, ...snap.data() }));
        }
      },
      (err) => console.warn("usePaymentSettings error:", err.message)
    );
    return () => unsub();
  }, []);

  return settings;
}

export function formatCountdown(msRemaining) {
  if (msRemaining <= 0) return "Expired";
  const totalMinutes = Math.floor(msRemaining / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${minutes}m left`;
}
