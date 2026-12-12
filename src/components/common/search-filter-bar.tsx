"use client";

import React from "react";
import { Search } from "@/components/icons/animated-icons";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

interface SearchFilterBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  placeholder?: string;
  categories?: string[];
  selectedCategory?: string;
  onCategoryChange?: (category: string) => void;
  className?: string;
}

export function SearchFilterBar({
  searchQuery,
  onSearchChange,
  placeholder = "Search...",
  categories = [],
  selectedCategory,
  onCategoryChange,
  className,
}: SearchFilterBarProps) {
  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row items-center gap-3 justify-between w-full select-none",
        className
      )}
    >
      {/* Search Input with Leading Icon */}
      <div className="relative w-full sm:w-80">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          placeholder={placeholder}
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full text-xs pl-9 pr-3 py-2 rounded-lg border border-border bg-card placeholder:text-muted-foreground/60 outline-none focus:border-primary transition-colors"
        />
      </div>

      {/* Category Filter Chips */}
      {categories.length > 0 && onCategoryChange && (
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 scrollbar-none">
          {categories.map((cat) => (
            <Button
              key={cat}
              variant={selectedCategory === cat ? "default" : "outline"}
              size="xs"
              onClick={() => onCategoryChange(cat)}
              className="text-[11px] font-medium shrink-0 h-7 px-2.5 rounded-md"
            >
              {cat}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
