# Digital Market Ia — Guidelines

## Components

The design system exports these components — import them from `@ws-1ed0c55be48c1725f5d0/6620f052-bfbf-4d59-96a7-419ab0dd0286` and compose them before building anything from scratch:

`AiStudioEditor`, `AiStudioForm`, `AlertDialogAction`, `AlertDialogCancel`, `AlertDialogContent`, `AlertDialogDescription`, `AlertDialogFooter`, `AlertDialogHeader`, `AlertDialogOverlay`, `AlertDialogPortal`, `AlertDialogTitle`, `AlertDialogTrigger`, `AlertDialog`, `ArticleCover`, `ArticleEditor`, `Button`, `CartReminder`, `CatalogView`, `Checkbox`, `Choice`, `Confirm`, `Constants`, `CookieBanner`, `CvForm`, `CvPreview`, `DialogClose`, `DialogContent`, `DialogDescription`, `DialogFooter`, `DialogHeader`, `DialogOverlay`, `DialogPortal`, `DialogTitle`, `DialogTrigger`, `Dialog`, `DropdownMenuCheckboxItem`, `DropdownMenuContent`, `DropdownMenuGroup`, `DropdownMenuItem`, `DropdownMenuLabel`, `DropdownMenuPortal`, `DropdownMenuRadioGroup`, `DropdownMenuRadioItem`, `DropdownMenuSeparator`, `DropdownMenuShortcut`, `DropdownMenuSubContent`, `DropdownMenuSubTrigger`, `DropdownMenuSub`, `DropdownMenuTrigger`, `DropdownMenu`, `EbookDetails`, `EbookFields`, `EbookMedia`, `Empty`, `Field`, `FileManager`, `Footer`, `GscError`, `GuideArticleView`, `Header`, `Input`, `Label`, `LatestNews`, `LegalPage`, `LoadError`, `Loading`, `Logo`, `NewsBrowser`, `NewsCover`, `NewsGrid`, `Notice`, `PageTitle`, `PagedList`, `Pill`, `ProductCard`, `ProductCover`, `ProductForm`, `ProductGrid`, `QueryView`, `RouteError`, `Row`, `SearchBar`, `SelectContent`, `SelectGroup`, `SelectItem`, `SelectLabel`, `SelectScrollDownButton`, `SelectScrollUpButton`, `SelectSeparator`, `SelectTrigger`, `SelectValue`, `Select`, `SerpPreview`, `SheetClose`, `SheetContent`, `SheetDescription`, `SheetFooter`, `SheetHeader`, `SheetOverlay`, `SheetPortal`, `SheetTitle`, `SheetTrigger`, `Sheet`, `SourceError`, `Stat`, `StatusPill`, `Switch`, `Textarea`, `Todo`, `Toggle`, `TopicLinks`, `UserError`

Per-component details (import stanzas, props, variants, examples) live in `.lovable/rules/libraries/{slug}/components.md` — on disk, not auto-loaded. Read that file or the component source when the name alone isn't enough.

## Theme Files

The design system's theme is delivered through the following files. The author's original source files carry the full wiring the design system needs — variable declarations, framework-specific directives, provider objects, etc. — and are the canonical import target.

- `@ws-1ed0c55be48c1725f5d0/6620f052-bfbf-4d59-96a7-419ab0dd0286/styles.css` (source — preferred import)
- `@ws-1ed0c55be48c1725f5d0/6620f052-bfbf-4d59-96a7-419ab0dd0286/dist/tokens.css` (auto-generated flat list of CSS custom properties — a raw-values fallback only; does NOT carry framework-specific wiring that the source files above provide)

