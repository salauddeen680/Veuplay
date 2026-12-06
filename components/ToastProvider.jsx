"use client";

import { useEffect } from "react";
import { useToast } from "@/hooks/use-toast";

export default function ToastProvider({ children }) {
  const { toast } = useToast();

  useEffect(() => {
    const handler = (e) => {
      const detail = e.detail || {};
      toast({
        title: detail.title || "Notice",
        description: detail.description || "",
        variant: detail.variant || "default",
      });
    };
    window.addEventListener("veuplay-toast", handler);
    return () => window.removeEventListener("veuplay-toast", handler);
  }, [toast]);

  return <>{children}</>;
}
