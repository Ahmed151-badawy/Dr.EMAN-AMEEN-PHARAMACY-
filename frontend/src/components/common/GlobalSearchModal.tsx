import React from "react";
import type { NavItemKey } from "../layout/navigation";
import { SearchDialog } from "./global-search/SearchDialog";

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab: (tab: NavItemKey, searchParam?: string) => void;
}

/** Mounted only while open, so every opening starts empty. */
export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ isOpen, onClose, onNavigateTab }) =>
  isOpen ? <SearchDialog onClose={onClose} onNavigateTab={onNavigateTab} /> : null;
