# Graph Report - .  (2026-12-05)

## Corpus Check
- 234 files · ~413,760 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2984 nodes · 6033 edges · 243 communities (174 shown, 69 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 340 edges (avg confidence: 0.8)
- Token cost: 566,994 input · 0 output

## Community Hubs (Navigation)
- Passkey Records
- Activation & Open Lanes
- Passkey Authenticator & Codec
- Shortcut Rules
- Update Check & Wake Rules
- Messenger Calls-Off Notice
- Diagnostics Ring
- Banner Auto-Clear
- Recent Conversations & Walk
- Recipe Runner
- Service View Manager
- App Lock Controller
- Activation & Hibernation Rules
- Shopee Recipe
- Discord Thread Fixture
- Download Toast Layer
- Banish & Mute Rules
- Architecture Overview
- Sealed Stores
- Downloads Pane
- Shared Facebook Identity
- Main Bootstrap
- Guarded Actions Design
- IPC Sender Policy & Loading
- Biome Config
- Engineering Guardrails
- Pin Reminders Design
- Messenger Photo Zoom
- In-Page Conversation Open
- Quiet Hours
- Navigation & Call Policy
- Discord Recipe
- Release Pipeline
- Pinned Band UI
- Home Surface Activation
- Tray Icons
- Image Zoom
- Passkeys Pane
- Home Picker Design
- Facebook Identity Design
- Download Rules
- Home Staging Logic
- WhatsApp Recipe
- CBOR & WebAuthn Crypto
- Hardening Design
- Download Manager Actions
- Instagram Recipe
- Quick Switcher
- Settings View
- TypeScript Config
- View Windows & Sessions
- Hibernation Controller
- Notification Rules
- Shell App & Credential Confirm
- README Media Capture
- App Icon Artwork
- Pin Store
- Zalo Recipe
- README & Product Pitch
- Dev Dependencies
- Banner To Conversation Design
- App Lock Design
- Context Menu
- Reminder Announcement
- Downloads E2E
- Fullscreen E2E
- Rail & Home Screenshots
- Wake Captions
- Download Item Shape
- Mute Menu
- Mute Timer
- Recipe Hooks Catalog
- Mute Semantics
- Pinned Messages Design
- Package Scripts
- Download Manager
- Crash Resilience
- Pin Rules
- Chat-Only Principle
- Social Login Spec
- Light Sleep And Notification
- Shopee
- Identity Policy
- Toast
- Downloads Test
- Tiktok Chat Service Spec
- Tile Reorder Live Gap Spec
- Goetia Passkeys Spec
- Slack Thread Open Spec
- Download History
- Tiktok
- Calls Off
- Pinnedband
- Check For Updates Spec
- Check For Updates Spec (2)
- Home Redesign And Summon Cap
- Unread Banners
- Banner
- Slack Service Spec
- Calls And Screen Share Spec
- Downloads Spec
- Diagnostics Pane Spec
- Package
- Discord
- Badges
- Shortcutspane
- Summon
- Reorder Spec
- Reload Guard Spec
- Off Chat Link
- Stale Notes
- Slack
- Reordertile
- Format
- Claude
- Loop Invariant Performance
- Calls And Screen Share Spec (2)
- Build Notification Icons
- Downloads Test (2)
- Prompt
- Call Policy
- Layout
- Loading Overlay
- Toast (2)
- Picktile
- Guarded Actions Spec
- Passkeys Spec
- Pin Reminders Lock Spec
- Pins Spec
- Shortcuts Spec
- Code Signing And Notarization
- Shots D
- Release
- Notification Icons
- Emoji Text
- Call Window Spec
- Lock Spec
- Popups Spec
- Messenger Empty Tab
- Waking Light
- Security Performance Hardenin
- Release Workflow Spec
- Zoom Signout And Recents Desi
- Login Purge Spec
- Slack Mac
- Teams Mac
- Tiktok (2)
- Banner Title
- Lock Rules
- Notification Throttle
- Open Reply
- Summon Hotkey
- Title
- Railreorderprompt
- Download Filter
- Purge Copy
- Diagnostics Spec
- Pin Reminders Spec
- Restart Spec
- Settings Backup Spec
- Rebindable Shortcuts Spec
- Tray Win
- Instagram Mac
- Teams
- Click Point
- Coalesce
- Navigation Audit
- Tile Menu
- Zoom Rules
- Teams (2)
- Overlay Badge
- Banish Spec
- Purge Spec
- Stalled Load Spec
- Updates Spec
- Release Body
- Instagram Chat Service Spec
- Summon Hotkey Spec
- Slack (2)
- Traytemplate
- Backoff
- Client Hints
- Reload Guard
- Ua
- Visibility Spoof
- Index
- Instagram
- Fuzzy
- Reorder
- Summongauge
- Peek Spec
- Meta Conversation Test
- Package (2)
- Readme Showcase Spec
- Social Login Spec (2)
- Pins At Rest Spec
- Package (3)
- Package (4)
- Package (5)
- Package (6)
- Package (7)
- Package (8)
- Package (9)
- Package (10)
- Package (11)
- Package (12)
- Package (13)
- Package (14)
- Instagram (2)
- Discord (2)
- Messenger
- Telegram
- Whatsapp
- Zalo
- Loading
- Whatsapp Chat
- Check For Updates Spec (3)
- Social Login Spec (3)
- Electron Builder
- Electron Builder (2)
- Electron Builder (3)
- Pnpm Workspace
- Blank
- Telegram (2)
- Zalo 5plus
- Zalo (2)

## God Nodes (most connected - your core abstractions)
1. `ServiceId` - 224 edges
2. `registerIpcHandlers()` - 60 edges
3. `ServiceViewManager` - 53 edges
4. `Goetia engineering guardrails` - 51 edges
5. `Recipe` - 43 edges
6. `AppContext` - 42 edges
7. `DownloadManager` - 34 edges
8. `Settings` - 28 edges
9. `startRecipe()` - 27 edges
10. `serviceById()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `Toast layer MessagePort protocol (no new IPC channel)` --semantically_similar_to--> `CallsSettingWatcher`  [INFERRED] [semantically similar]
  docs/superpowers/specs/2026-11-10-download-toast-design.md → src/main/calls-setting.ts
- `Banner stacking per conversation (groupId)` --implements--> `bannerGroupId()`  [INFERRED]
  docs/superpowers/specs/2026-11-12-banner-auto-clear-design.md → src/main/lib/notification-rules.ts
- `A mute ending on the reminder instant ends first` --rationale_for--> `announceReminders()`  [INFERRED]
  docs/superpowers/specs/2026-11-14-pin-reminders-design.md → src/main/pin-reminders.ts
- `Calls-off tile mark (top-left)` --references--> `isCallsOff()`  [INFERRED]
  docs/superpowers/specs/2026-10-03-messenger-calls-off-notice-design.md → src/shared/calls-off.ts
- `shopee.html fixture (expanded mini-chat, header badge 31)` --shares_data_with--> `chatHeader()`  [INFERRED]
  tests/fixtures/shopee.html → src/preload/recipes/shopee.ts

## Import Cycles
- 3-file cycle: `src/main/activate.ts -> src/main/ipc-handlers.ts -> src/main/notifications.ts -> src/main/activate.ts`

## Hyperedges (group relationships)
- **Messenger recipe DOM fixtures (oracles for count, mute, banners, zoom)** — tests_fixtures_messenger_fixture, tests_fixtures_messenger_empty_tab_fixture, tests_fixtures_messenger_link_card_fixture, tests_fixtures_messenger_muted_fixture, tests_fixtures_messenger_reaction_fixture, tests_fixtures_messenger_media_viewer_fixture [INFERRED 0.85]
- **Chat-only containment mechanisms** — claude_chat_only_principle, claude_hidechrome_hook, claude_chatpaths_snapback, claude_off_chat_link_divert, claude_reload_only_way_back [EXTRACTED 1.00]
- **Unsigned release trust chain (checksums, attestation, bypass)** — _github_workflows_release_sha256sums, _github_workflows_release_build_provenance_attestation, readme_checksum_verification, readme_gatekeeper_bypass, claude_packaging [INFERRED 0.85]
- **Banner/pin click resolves through open lanes** — docs_superpowers_specs_2026_08_17_banner_to_conversation_design_lane_a_replay_click, docs_superpowers_specs_2026_08_17_banner_to_conversation_design_lane_b_synthetic_href, docs_superpowers_specs_2026_09_05_slack_thread_open_design_url_open_lane, src_main_lib_notification_click_resolvebannerclick, src_preload_lib_conversation_open_openconversationinpage [INFERRED 0.85]
- **Silence without blindness: badges keep counting under mute, quiet hours, sleep and lock** — docs_superpowers_specs_2026_08_16_quiet_hours_design_quiet_hours, docs_superpowers_specs_2026_08_16_light_sleep_and_notification_click_through_design_light_sleep, docs_superpowers_specs_2026_09_09_app_lock_design_app_lock, docs_superpowers_specs_2026_09_09_app_lock_design_banner_redaction_while_locked [INFERRED 0.75]
- **safeStorage-sealed local secrets and user data** — docs_superpowers_specs_2026_09_09_app_lock_design_passcode_scrypt, docs_superpowers_specs_2026_08_25_pinned_messages_design_pinned_messages, docs_superpowers_specs_2026_09_01_shared_facebook_identity_design_identity_seeds_marker [INFERRED 0.65]
- **safeStorage-sealed envelope stores (pins shape)** — src_main_pins_pinstore, src_main_download_history_downloadhistorystore, src_main_recents_recentsstore [EXTRACTED 1.00]
- **Toast-or-banner announcement path** — src_main_lib_download_rules_announcevia, src_main_toast_layer_toastlayer, src_main_banners_bannershelf, src_main_pin_reminders_announcereminders, src_main_downloads_downloadmanager [EXTRACTED 1.00]
- **Guarded action enforcement** — src_shared_lock_guardedaction, src_shared_lock_sameaction, src_main_ipc_handlers_authorized, src_shared_lock_guardon, src_shared_lock_guardgroupof [EXTRACTED 1.00]
- **Home screen surfaces** — docs_media_welcome_light_screenshot, docs_media_pins_light_screenshot, docs_media_welcome_light_summon_gauge, docs_media_welcome_light_staged_summon_banish, docs_media_welcome_light_summoned_unbound_bands, docs_media_welcome_light_purge_all_logins [INFERRED 0.85]
- **Settings modal panes** — docs_media_settings_light_screenshot, docs_media_settings_dark_screenshot, docs_media_passkeys_light_screenshot, docs_media_passkeys_dark_screenshot [INFERRED 0.85]
- **Pin board states** — docs_media_pins_light_in_progress_pin, docs_media_pins_light_due_reminder, docs_media_pins_light_banished_pin [INFERRED 0.85]
- **macOS tray template icon set** — resources_tray_traydottemplate, resources_tray_traydottemplate_2x, resources_tray_traydotwarntemplate, resources_tray_traydotwarntemplate_2x, resources_tray_traytemplate, resources_tray_traytemplate_2x, resources_tray_traywarntemplate, resources_tray_traywarntemplate_2x, resources_tray_traytemplate_macos_template_icon [EXTRACTED 1.00]
- **Windows tray icon set** — resources_tray_tray_win_dot_warn, resources_tray_tray_win_dot, resources_tray_tray_win_warn, resources_tray_tray_win, resources_tray_tray_win_windows_color_tray_icon [EXTRACTED 1.00]
- **Tray status marks (update dot, warning sign)** — resources_tray_traydottemplate_update_dot_mark, resources_tray_traywarntemplate_warning_sign_mark, src_main_lib_tray_marks [INFERRED 0.85]
- **Timed mute (per-service and global)** — docs_superpowers_specs_2026_09_20_timed_mute_design_muteduntil_expiry, docs_superpowers_specs_2026_09_21_timed_global_mute_design_globalmuteduntil, docs_superpowers_specs_2026_09_20_timed_mute_design_mutetimercontroller, docs_superpowers_specs_2026_09_21_timed_global_mute_design_mute_choices, docs_superpowers_specs_2026_09_20_timed_mute_design_setservicemuted, docs_superpowers_specs_2026_09_21_timed_global_mute_design_setglobalmuted [EXTRACTED 1.00]
- **Conversation list rows: match the title element, never the preview beneath** — tests_fixtures_shopee_chat_row_shop_title, tests_fixtures_shopee_chat_row_preview_span, tests_fixtures_teams_chat_title_chat_list_item, tests_fixtures_teams_chat_message_preview_chat_list_item [INFERRED 0.85]
- **Threads with no anchor or URL: opened by clicking a root-message or sidebar control** — tests_fixtures_discord_thread_thread_sidebar_button, tests_fixtures_discord_thread_message_accessories_open_thread, tests_fixtures_slack_thread_reply_bar_view_thread, tests_fixtures_slack_thread_threads_flexpane, tests_fixtures_teams_chat_no_href_rows [INFERRED 0.85]
- **Shopee's only unhashed handles below the mini-chat host** — tests_fixtures_shopee_chat_shopee_react_input, tests_fixtures_shopee_chat_shopee_react_dropdown, tests_fixtures_shopee_chat_react_virtualized_grid, tests_fixtures_shopee_chat_hashed_classes [EXTRACTED 1.00]
- **Goetia Software Authenticator Ceremony** — docs_superpowers_specs_2026_08_30_goetia_passkeys_design_webauthn_shim, docs_superpowers_specs_2026_08_30_goetia_passkeys_design_passkey_authenticator, docs_superpowers_specs_2026_08_30_goetia_passkeys_design_passkey_store, docs_superpowers_specs_2026_08_30_goetia_passkeys_design_rpid_validation, docs_superpowers_plans_2026_08_30_goetia_passkeys_webauthn_crypto [EXTRACTED 1.00]
- **Chat-only containment: CSS is cosmetic, chatPaths contains, reload is the escape** — docs_superpowers_specs_2026_08_13_microsoft_teams_service_design_hash_aware_chatpaths, docs_superpowers_specs_2026_08_13_microsoft_teams_service_design_no_css, docs_superpowers_specs_2026_08_12_slack_service_design_slack_chat_only_css, docs_superpowers_specs_2026_08_13_service_back_affordance_design_no_back_affordance, docs_superpowers_specs_2026_08_14_reload_guard_design_reload_guard [INFERRED 0.85]
- **Call containment: inert guest, adopted hardened window, widened media permissions, mac entitlements** — docs_superpowers_specs_2026_08_16_calls_and_screen_share_design_call_policy, docs_superpowers_specs_2026_08_16_calls_and_screen_share_design_inert_guest, docs_superpowers_specs_2026_08_16_calls_and_screen_share_design_call_window_adoption, docs_superpowers_specs_2026_08_16_calls_and_screen_share_design_permission_call_origins, docs_superpowers_specs_2026_08_16_calls_and_screen_share_design_mac_entitlements [EXTRACTED 1.00]
- **Home as a shell surface: the overlay invariant end to end** — docs_superpowers_specs_2026_08_09_home_screen_and_service_composition_design_homeopen_surface, docs_superpowers_specs_2026_08_09_home_screen_and_service_composition_design_home_setopen_channel, docs_superpowers_specs_2026_08_09_home_screen_and_service_composition_design_anyoverlayopen, docs_superpowers_specs_2026_08_09_home_screen_and_service_composition_design_activate_show_option, docs_superpowers_specs_2026_08_09_home_screen_and_service_composition_design_overlay_invariant, docs_superpowers_specs_2026_08_09_home_screen_and_service_composition_design_activateservice_clears_home, docs_superpowers_specs_2026_08_10_restore_last_active_service_design_startup_hidden_activation [EXTRACTED 1.00]
- **src/shared/welcome.ts pure helper family** — docs_superpowers_specs_2026_08_08_welcome_screen_design_builddisabledpatch, docs_superpowers_specs_2026_08_09_home_screen_and_service_composition_design_summondelta, docs_superpowers_specs_2026_08_10_welcome_sections_and_selling_points_design_welcomesections, docs_superpowers_specs_2026_08_11_home_board_and_service_ordering_design_byname, docs_superpowers_specs_2026_08_11_home_board_and_service_ordering_design_summonorder, docs_superpowers_specs_2026_08_11_home_board_and_service_ordering_design_matchesquery [EXTRACTED 1.00]
- **Goetia Brand Identity System (mark, wordmark, tagline, palette)** — docs_media_banner_ember_portal_mark, docs_media_banner_wordmark, docs_media_banner_tagline, docs_media_banner_ember_palette, resources_icon, src_renderer_src_tokens [INFERRED 0.85]
- **Theme-Agnostic Rendering Strategy (transparent bg, presentation-attribute fallbacks, prefers-color-scheme refinement)** — docs_media_banner_banner, docs_media_banner_theme_resilient_fallback, docs_media_banner_tagline, docs_media_banner_ember_palette [EXTRACTED 1.00]
- **TikTok service visual identity asset set (rail logo + per-platform notification icons)** — src_renderer_src_assets_logos_tiktok_logo, resources_notification_icons_tiktok_icon, resources_notification_icons_tiktok_mac_icon [INFERRED 0.85]
- **Shell renderer containment: self-only CSP across both shell documents** — src_renderer_index_csp, src_renderer_loading_csp, src_renderer_index_shell_document, src_renderer_loading_document [INFERRED 0.95]
- **Degraded-page states requiring a keep-alive click** — tests_fixtures_zalo_dormant_fixture, tests_fixtures_shopee_collapsed_fixture, tests_fixtures_zalo_dormant_trusted_activation_click, tests_fixtures_shopee_collapsed_pill_keepalive_target [INFERRED 0.85]
- **Title-derived unread signals (no DOM count available)** — tests_fixtures_whatsapp_title_count_fallback, tests_fixtures_discord_title_dot_indirect, tests_fixtures_whatsapp_fixture, tests_fixtures_discord_fixture [INFERRED 0.75]
- **Paired base/-mac notification icon assets per service** — resources_notification_icons_discord_icon, resources_notification_icons_discord_mac_icon, resources_notification_icons_messenger_icon, resources_notification_icons_messenger_mac_icon, resources_notification_icons_shopee_icon, resources_notification_icons_shopee_mac_icon [INFERRED 0.85]
- **Shared design language: white glyph centred on solid brand-colour squircle** — resources_notification_icons_discord_icon, resources_notification_icons_messenger_icon, resources_notification_icons_shopee_icon, resources_notification_icons_discord_brand_squircle_icon_system [INFERRED 0.85]
- **macOS inset variants sized for banner rounding/shadow** — resources_notification_icons_discord_mac_icon, resources_notification_icons_messenger_mac_icon, resources_notification_icons_shopee_mac_icon, resources_notification_icons_discord_mac_inset_variant_convention [INFERRED 0.85]
- **Chat-service notification icon assets (default platform variants)** — resources_notification_icons_telegram_icon, resources_notification_icons_whatsapp_icon, resources_notification_icons_zalo_icon, resources_notification_icons_telegram_service_notification_icon_set [INFERRED 0.85]
- **macOS -mac icon variants sharing the inset-padding convention** — resources_notification_icons_telegram_mac_icon, resources_notification_icons_whatsapp_mac_icon, resources_notification_icons_zalo_mac_icon, resources_notification_icons_telegram_mac_platform_variant_convention [INFERRED 0.85]
- **Per-service visual identity assets across renderer UI and OS notifications** — src_renderer_src_assets_logos_shopee_shopee, resources_notification_icons_telegram_icon, resources_notification_icons_whatsapp_icon, resources_notification_icons_zalo_icon, src_renderer_src_assets_logos_shopee_service_identity_asset_pipeline [INFERRED 0.75]

## Communities (243 total, 69 thin omitted)

### Community 0 - "Passkey Records"
Cohesion: 0.06
Nodes (48): accountLabel(), clock(), isB64(), parsePasskeys(), Passkey, passkeyViews(), AssertionRequest, base64Field() (+40 more)

### Community 1 - "Activation & Open Lanes"
Cohesion: 0.09
Nodes (42): activateService(), applyLocked(), onScreenKey(), openActivityEntry(), openPin(), openRecentEntry(), performBannerAction(), presentSurface() (+34 more)

### Community 2 - "Passkey Authenticator & Codec"
Cohesion: 0.06
Nodes (17): KeyCodec, CeremonyInput, Deps, PasskeyAuthenticator, PasskeyPrompt, Verification, PasskeyStore, codec (+9 more)

### Community 3 - "Shortcut Rules"
Cohesion: 0.08
Nodes (43): canonical(), Chord, chordFromInput(), CODE_KEYS, holderOf(), isReserved(), join(), KEYS (+35 more)

### Community 4 - "Update Check & Wake Rules"
Cohesion: 0.06
Nodes (22): compareVersions(), isNewer(), parseLatestRelease(), parts(), releaseUrl(), endsWake(), stallDetail(), WakeEnd (+14 more)

### Community 5 - "Messenger Calls-Off Notice"
Cohesion: 0.07
Nodes (29): Calls and screen share — design, Messenger calls-off notice — design, facebook call_blocked_until ("Incoming call sounds"), Calls-off tile mark (top-left), Calls hooks fail closed, Turn On Incoming Calls tile menu item, CallsSettingDeps, CallsSettingWatcher (+21 more)

### Community 6 - "Diagnostics Ring"
Cohesion: 0.08
Nodes (36): childGoneLine(), Diagnostics, DiagnosticsDeps, errorLine(), formatReport(), onOff(), pageLabel(), recipeTransition() (+28 more)

### Community 7 - "Banner Auto-Clear"
Cohesion: 0.07
Nodes (26): Banner auto-clear — design, A banner lives only while its ActivityLog entry does, Dead banner dropped after an hour, Banner stacking per conversation (groupId), Trusted zero (ready + own document + ZERO_DWELL_MS), BannerHandle, BannerRegistry, BannerShelf (+18 more)

### Community 8 - "Recent Conversations & Walk"
Cohesion: 0.08
Nodes (32): Jump to next unread design, nextUnread rail walk (lib/unread-jump.ts), Recent conversations — design, conversation:active service channel, Recent is the conversations you opened, Next/Previous Conversation chord walk, clampText(), conversationFromTitle() (+24 more)

### Community 9 - "Recipe Runner"
Cohesion: 0.07
Nodes (17): startRecipe(), Recipe, SynthBanner, harness(), harness(), hashRouted, recipe, harness() (+9 more)

### Community 10 - "Service View Manager"
Cohesion: 0.08
Nodes (4): StartupSurface, ServiceViewManager, toggleDetachedDevTools(), ServiceId

### Community 11 - "App Lock Controller"
Cohesion: 0.08
Nodes (18): Credential, derive, LockController, LockDeps, LockFile, LockStore, PendingOpen, UnlockRequest (+10 more)

### Community 12 - "Activation & Hibernation Rules"
Cohesion: 0.08
Nodes (31): Legacy guardActions migration, HibernationCandidate, shouldHibernate(), accept(), BACKUP_KEYS, BackupFile, backupFileName(), BackupKey (+23 more)

### Community 13 - "Shopee Recipe"
Cohesion: 0.08
Nodes (32): flat(), inside(), walkPages(), chatBody(), chatHeader(), chatPane(), findRow(), listPane() (+24 more)

### Community 14 - "Discord Thread Fixture"
Cohesion: 0.07
Nodes (42): MUTED_TOKENS, Discord thread fixture, Sidebar item data-list-item-id=channels___<id>, Discord channel sidebar list (data-list-id=channels), Message list items id=chat-messages-<channel>-<message>, Channel #general-ticketbox (aria-current=page), Open Thread accessory (#message-accessories-<thread>), Thread sidebar item (typeThread, role=button, no href) (+34 more)

### Community 15 - "Download Toast Layer"
Cohesion: 0.12
Nodes (16): Download toast — design, Never Open a file (reveal only), Toast layer MessagePort protocol (no new IPC channel), announceVia(), parseToastReply(), pauseClock(), resumeClock(), startClock() (+8 more)

### Community 16 - "Banish & Mute Rules"
Cohesion: 0.08
Nodes (18): BanishCandidate, shouldBanish(), stampSummoned(), summonedIds(), dueUnmutes(), globalMuteDue(), nextMuteExpiry(), errorText() (+10 more)

### Community 17 - "Architecture Overview"
Cohesion: 0.08
Nodes (35): Badge aggregator, Electron as the desktop shell, Graphite minimal design system, Hibernation controller, Notification router, Per-service unread recipes, Per-service persist: session isolation, Goetia Chat Client Design Spec (+27 more)

### Community 18 - "Sealed Stores"
Cohesion: 0.10
Nodes (15): PasskeysFile, SealedFile, WakingTracker, installBlankOpenShim(), Slack Logo SVG (renderer asset), Slack Brand Mark (four-lozenge hash), Monochrome 24x24 Service Glyph Convention, serviceById() (+7 more)

### Community 19 - "Downloads Pane"
Cohesion: 0.12
Nodes (22): CapTrimToast(), NO_IDS, NO_SERVICES, BAND, Body(), DownloadsPane(), files(), isMac (+14 more)

### Community 20 - "Shared Facebook Identity"
Cohesion: 0.10
Nodes (10): CookieJar, debugIdentity(), IdentityShare, removalUrl(), SeedsFile, build(), FakeJar, jarFor() (+2 more)

### Community 21 - "Main Bootstrap"
Cohesion: 0.12
Nodes (25): openReleasePage(), e2eCallsOff, e2eUpdate, userDataArg, shellCrashStep(), AV_STATUS, Block, blocked() (+17 more)

### Community 22 - "Guarded Actions Design"
Cohesion: 0.14
Nodes (27): Guarded actions design, authorized() guard check, Guarded-action consent slot, Download history and guard audit — design, settings:update appLock bypass fix, Checkbox gutter selection (model A), Guard audit of harm-capable actions, Open folder (the one shell.openPath) (+19 more)

### Community 23 - "IPC Sender Policy & Loading"
Cohesion: 0.11
Nodes (23): ipcSenderAllowed(), BG, LoadingState, api, GoetiaLoadingApi, LoadingState, allowed, api (+15 more)

### Community 24 - "Biome Config"
Cohesion: 0.07
Nodes (27): css, parser, files, includes, formatter, indentStyle, indentWidth, lineWidth (+19 more)

### Community 25 - "Engineering Guardrails"
Cohesion: 0.13
Nodes (28): Banner lives only while its ActivityLog entry does (BannerRegistry), Banner click opens through lanes (resolveBannerClick), Banner title parsed into conversation and sender (splitBannerTitle), Diagnostics evidence lines (ctx.diag.note), Downloads are saved, never opened (DownloadManager), Goetia engineering guardrails, Guarded actions recorded (four guard groups), Home is a destination, not a toggle (+20 more)

### Community 26 - "Pin Reminders Design"
Cohesion: 0.13
Nodes (18): Pin reminders — design, Due state derived, never stored, A mute ending on the reminder instant ends first, pins:remindMenu shell-only channel, Silence takes the sound, never the announcement, dueReminders(), nextReminder(), REMIND_CHOICES (+10 more)

### Community 27 - "Messenger Photo Zoom"
Cohesion: 0.13
Nodes (15): Messenger photo zoom — design, Structural viewer keys (aspect-ratio box, object-fit contain), Recipe zoomableImage(img) hook, recipes, messenger, bannersFromRows(), conversationFromRows(), countUnreadRows() (+7 more)

### Community 28 - "In-Page Conversation Open"
Cohesion: 0.10
Nodes (16): MaybePromise, openConversationInPage(), OpenOptions, Point, urlKey(), installOffChatRouteDivert(), startReadyPoll(), visiblyPresent() (+8 more)

### Community 29 - "Quiet Hours"
Cohesion: 0.15
Nodes (16): Quiet hours design, Local wall-clock time math (DST-safe, self-correcting timer), Manual unmute override (quietOverrideWindowStart, macOS DND rule), Quiet hours as scheduled global mute, Midnight-crossing window belongs to the day it starts, minutesOf(), muteToggleResult(), nextBoundary() (+8 more)

### Community 30 - "Navigation & Call Policy"
Cohesion: 0.12
Nodes (17): CallsHook, CallLoadFailure, callLoadFailureAction(), callLoadFailureLine(), ALLOWED_HOSTS, isNavigationAllowed(), shouldContainNavigation(), CALL_SURFACE_OK (+9 more)

### Community 31 - "Discord Recipe"
Cohesion: 0.14
Nodes (18): accessoryFor(), discord, discordThreadUrl(), openDiscordThread(), parseDiscordItemUrl(), parseDiscordThreadUrl(), rendersMessagesOf(), routeInPage() (+10 more)

### Community 32 - "Release Pipeline"
Cohesion: 0.12
Nodes (25): Build job (mac/win matrix), Build provenance attestation, Publish release job, Release workflow (tag v*), SHA256SUMS.txt checksums, Electron fuses, Packaging (ad-hoc signed DMG, fuse verification), Passkeys software authenticator in main (+17 more)

### Community 33 - "Pinned Band UI"
Cohesion: 0.13
Nodes (13): Home - Pinned band (dark), Banished pin (dimmed), Due reminder, In-progress pin, Home - Pinned band (light), chordLabel(), ClockIcon(), NO_PINS (+5 more)

### Community 34 - "Home Surface Activation"
Cohesion: 0.11
Nodes (24): Portal.tsx, resolveActivation, Startup zero-view guard, Welcome.tsx, Welcome is derived, not flagged, views.activate show option, activateService clears homeOpen, anyOverlayOpen (+16 more)

### Community 35 - "Tray Icons"
Cohesion: 0.13
Nodes (20): Windows tray icon (plain), Windows tray icon (update dot), Windows tray icon (update dot + warning), Windows tray icon (warning), Windows color tray icon, macOS tray template (update dot), macOS tray template @2x (update dot), Update dot mark (+12 more)

### Community 36 - "Image Zoom"
Cohesion: 0.16
Nodes (19): attachZoom(), bindImage(), bound, build(), clampPan(), FIT, fitted(), magnifier() (+11 more)

### Community 37 - "Passkeys Pane"
Cohesion: 0.13
Nodes (12): Settings - Passkeys pane (dark), Settings - Passkeys pane (light), ContentPlaceholder(), dateOf(), PasskeysPane(), PurgeConfirm(), connectShell(), PinToastState (+4 more)

### Community 38 - "Home Picker Design"
Cohesion: 0.13
Nodes (23): buildDisabledPatch, Welcome confirm flow, Service picker grid, Escape leaves Home, Seeded, staged picker, Settings loses the enable toggle, summonDelta, Dispel button (+15 more)

### Community 39 - "Facebook Identity Design"
Cohesion: 0.17
Nodes (19): Shared Facebook identity design, FB_APP_IDS per-service app id gate, identity-seeds.json crash-recovery marker, persist:messenger as identity source of truth, Touch ID / native confirm before seeding, Shared Facebook identity (seed popup jar from persist:messenger), Six seeding guard rules (rule 6: target jar has no session), Stop, seed, re-navigate popup with httpReferrer (+11 more)

### Community 40 - "Download Rules"
Cohesion: 0.17
Nodes (17): Inflight, WillDownload, Announce, AskReason, bannerFor(), burstExceeded(), decideSave(), DownloadEnd (+9 more)

### Community 41 - "Home Staging Logic"
Cohesion: 0.16
Nodes (14): serviceAccelerator(), buildDisabledPatch(), byName(), capBlocked(), commitOrder(), enabledKey(), followLiveOrder(), matchesQuery() (+6 more)

### Community 42 - "WhatsApp Recipe"
Cohesion: 0.15
Nodes (13): press(), clickRow(), floatingVideo(), lendFullscreenControls(), openWhatsAppConversation(), ownPause(), watchPause(), WhatsAppChat (+5 more)

### Community 43 - "CBOR & WebAuthn Crypto"
Cohesion: 0.21
Nodes (16): RFC-8949, CborValue, compareBytes(), concat(), encodeCbor(), head(), attestationObject(), authenticatorData() (+8 more)

### Community 44 - "Hardening Design"
Cohesion: 0.12
Nodes (19): Hardening & remediation design, Accepted residual risk on a compromised unlocked session, Crash-reload counter reset only after uptime dwell, Electron fuses hardening, IPC sender/origin validation, Navigation containment per-service host allowlist, Stale reporting dedup / no-op setRuntime, Threat A: local same-user malware (+11 more)

### Community 46 - "Instagram Recipe"
Cohesion: 0.13
Nodes (8): Fiber, instagram, sharedMediaUrl(), PAGE, rows(), watchRows(), Fiber, reel

### Community 47 - "Quick Switcher"
Cohesion: 0.15
Nodes (13): Quick switcher (Cmd+K) (dark), Recent conversations, Quick switcher (Cmd+K) (light), BAND, logos, QuickSwitcher(), msUntilLabelChange(), nextLabelChange() (+5 more)

### Community 48 - "Settings View"
Cohesion: 0.14
Nodes (14): Settings - Appearance pane (dark), Settings - Appearance pane (light), commitNumberDraft(), close(), DAY_LABELS, DAY_ORDER, IMPORT_FAILURES, isMac (+6 more)

### Community 49 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): DOM, DOM.Iterable, ES2022, src, tests, vite/client, compilerOptions, jsx (+10 more)

### Community 51 - "Hibernation Controller"
Cohesion: 0.17
Nodes (4): HibernationController, harness(), quietWalk(), harness()

### Community 52 - "Notification Rules"
Cohesion: 0.27
Nodes (13): audioMuted(), BannerFailures, bannerGroupId(), blockedBySystem(), clip(), isWordless(), notificationTitle(), sanitizeBanner() (+5 more)

### Community 53 - "Shell App & Credential Confirm"
Cohesion: 0.15
Nodes (7): CredentialConfirm(), Props, FingerprintIcon(), Portal(), Props, SummonConfirm(), admittedCredentials()

### Community 54 - "README Media Capture"
Cohesion: 0.16
Nodes (12): capture(), isShell(), SURFACES, ALL_SERVICE_IDS, DEMO_PASSKEYS, DEMO_PINS, DEMO_RECENTS, NINE_UP (+4 more)

### Community 55 - "App Icon Artwork"
Cohesion: 0.15
Nodes (17): Goetia App Icon (glowing timer/orbit ring on dark squircle), Arc Gradient A (red #E23D28 to orange #FF7A1F), Arc Gradient B (orange #FF7A1F to yellow #FFD34D), White-Hot Core, Core Radial Gradient (white-hot to ember orange), macOS-style Dark Squircle App Icon Design, Ember Dissolve Trail, Ember Portal v2 Design (+9 more)

### Community 56 - "Pin Store"
Cohesion: 0.19
Nodes (5): PinStore, codec, denied, input(), legacyPin

### Community 57 - "Zalo Recipe"
Cohesion: 0.15
Nodes (10): allowFullscreen(), openZaloConversation(), zalo, zaloConversation(), Zalo chat fixture (zalo-chat.html), Zalo row name .conv-item-title__name, Zalo ReactVirtualized conversation list, Zalo open-conversation header title (+2 more)

### Community 58 - "README & Product Pitch"
Cohesion: 0.15
Nodes (16): Chat ONLY principle (post-ship), chatPaths containment, TikTok chat service, Claims first, screenshots as proof, docs/DEVELOPING.md split, Six selling points, Three tip cards that sell three things, Board layout (header / bands / pinned footer) (+8 more)

### Community 59 - "Dev Dependencies"
Cohesion: 0.13
Nodes (15): @biomejs/biome, devDependencies, @biomejs/biome, @playwright/test, tailwindcss, typescript, @vitejs/plugin-react, vitest (+7 more)

### Community 60 - "Banner To Conversation Design"
Cohesion: 0.16
Nodes (10): Banner to exact conversation design, BANNER_GRACE_MS (2 min): never destroy a view within grace of its last banner, Lane A: replay the page's own notification onclick, Lane B: synthetic banners carry an href (messenger, instagram), Preload notification registry (clickId, capped), Open-in-page for a live view (no SPA reboot, no waking cover), installNotificationShim(), NotificationShimHandle (+2 more)

### Community 61 - "App Lock Design"
Cohesion: 0.24
Nodes (12): App lock design, App lock: screen guard, not encryption, Banners redacted while locked, never suppressed, locked joins anyOverlayOpen, Banner click while locked parks one slot, replayed on unlock, Passcode stored as scrypt hash in safeStorage-sealed lock.json, Touch ID separately switchable, Unreadable credential fails closed (+4 more)

### Community 62 - "Context Menu"
Cohesion: 0.19
Nodes (10): buildContextMenuTemplate(), ContextMenuInfo, ContextMenuItem, edit(), image(), link(), spelling(), allEdit (+2 more)

### Community 64 - "Downloads E2E"
Cohesion: 0.19
Nodes (7): PAGE, armLock(), isShell(), isToast(), launch(), openPane(), verifyAfterFailure()

### Community 65 - "Fullscreen E2E"
Cohesion: 0.17
Nodes (11): ALL_BANISHED, click(), enterFullscreen(), IDS, inPage(), isShell(), launch(), PARTS (+3 more)

### Community 66 - "Rail & Home Screenshots"
Cohesion: 0.26
Nodes (13): Top rail with badges (dark), Muted service mark, Top rail with badges (light), Unread count badge, Home / welcome screen (dark), Purge all logins, Home / welcome screen (light), Staged Summon/Banish commit (+5 more)

### Community 67 - "Wake Captions"
Cohesion: 0.22
Nodes (7): Wake Captions Design Spec, Five load kinds (wake, reload, restart, purge, hand-back), null wakeKind renders the wake caption, ContentPlaceholder keyed on waking, not loading, MainLoads, LoadKind, wakeCaption()

### Community 69 - "Mute Menu"
Cohesion: 0.29
Nodes (10): GlobalMuteMenu, labelUnmute(), MUTE_CHOICES, hhmm(), MONTHS, MuteFor, muteLabel(), sameDay() (+2 more)

### Community 70 - "Mute Timer"
Cohesion: 0.19
Nodes (3): MuteTimerController, name(), announcer()

### Community 71 - "Recipe Hooks Catalog"
Cohesion: 0.23
Nodes (13): Discord Nitro coach-mark hide rule, Recipe hideChrome hook / css chrome hiding, facebook calls-off switch shown, never flipped (CallsSettingWatcher), Messenger photo viewer zooms through Goetia, Notification shim stringifies like the real constructor, attachZoom(img, host), Capture-phase load listener in service.ts, Messenger Photo Zoom Implementation Plan (+5 more)

### Community 72 - "Mute Semantics"
Cohesion: 0.26
Nodes (13): Mute means silence, never blindness, Quiet hours as scheduled global mute, Site-muted conversation never counts, Timed per-service mute design, mutedUntil expiry beside muted boolean, MuteTimerController, setServiceMuted, Timed global mute design (+5 more)

### Community 73 - "Pinned Messages Design"
Cohesion: 0.24
Nodes (11): Pinned messages design (todo dashboard on Home), Recipe hooks conversation(doc) / openConversation(doc, name), Focus altar board layout (pin 0 in progress by position), Goetia chords intercepted in before-input-event, PIN_CAP 50 with disabled menu item, Edit > Pin Selection (Cmd/Ctrl Shift S), Pinned messages as the user's todo list, Tally pill beside the Home sigil (+3 more)

### Community 74 - "Package Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, e2e, icons, lint, media, package:mac (+5 more)

### Community 77 - "Pin Rules"
Cohesion: 0.21
Nodes (7): BRAND_SEGMENTS, GENERIC_TITLES, isPermutation(), parsePins(), pinViews(), reminderTime(), KNOWN

### Community 78 - "Chat-Only Principle"
Cohesion: 0.20
Nodes (12): Product principle: chat ONLY, chatPaths snap-back containment, External links and call/identity popup exceptions, Logged-out loginUrl landing (TikTok, Shopee), Off-chat link opens in OS browser (offChatLinkUrl, route divert), Permission allowlist and on-screen-only fullscreen, Reload returns to service URL (reload guard), Keep advertising the authenticator everywhere (+4 more)

### Community 79 - "Social Login Spec"
Cohesion: 0.17
Nodes (12): IPC register() + SHELL_ONLY_CHANNELS sender check, Process boundaries (shell sandboxed, service views unsandboxed), Recipe.loginUrl Hook, Logged-out Login Landing Design Spec, TikTok Logged-out Shell, Identity Popup (Hardened Sign-in Window), IDENTITY_PROVIDERS Table, Popup vs Redirect OAuth Flows (+4 more)

### Community 80 - "Light Sleep And Notification"
Cohesion: 0.27
Nodes (9): Light Sleep and notification click-through design, Banner click on disabled service shows window only, Light Sleep (peek-while-hibernated), neverHibernate default flipped to false, PEEK_INTERVAL_MS (10 minutes per service), Peek lifecycle (hidden ensure, end on first unread report or PEEK_TIMEOUT_MS), PeekCandidate, peekInterval() (+1 more)

### Community 81 - "Shopee"
Cohesion: 0.27
Nodes (12): Telegram Notification Icon (blue rounded-square badge, white circle, paper-plane glyph, full bleed), Telegram macOS Notification Icon (blue squircle, white circle, paper-plane glyph, inset padding), macOS Notification Icon Variant Convention (-mac suffix pairs), Per-Service Notification Icon Asset Set, Brand-Color Squircle Icon Design Language, WhatsApp Notification Icon (green rounded-square badge, white speech-bubble handset glyph, full bleed), WhatsApp macOS Notification Icon (green squircle, white speech-bubble handset glyph, inset padding), Zalo Notification Icon (blue rounded-square badge, white 'Zalo' wordmark, full bleed) (+4 more)

### Community 82 - "Identity Policy"
Cohesion: 0.36
Nodes (8): hostMatches(), IDENTITY_PROVIDERS, IdentityProvider, identityUrlPatterns(), isIdentityHost(), isIdentityPopup(), parseHttps(), ROAMING_HOSTS

### Community 83 - "Toast"
Cohesion: 0.17
Nodes (9): action, card, chip, drain, el(), glyph, logos, main (+1 more)

### Community 85 - "Tiktok Chat Service Spec"
Cohesion: 0.18
Nodes (11): TikTok bot-detection risk, data-e2e selector surface, Messages nav-badge count source, Rejected: chat-list scan, Live selector recalibration (2026-08-07), Never hide the side-nav container itself, Instagram calibration caveat, hideChrome recipe hook (+3 more)

### Community 86 - "Tile Reorder Live Gap Spec"
Cohesion: 0.20
Nodes (11): Rail leading sigil, Drag-to-reorder on Home, moveTo, applySubsetOrder, macOS copy-cursor badge defect, Draft order, committed once on drag end, What the drag looks like, Pointer drag makes the reorder path e2e-testable (+3 more)

### Community 87 - "Goetia Passkeys Spec"
Cohesion: 0.20
Nodes (11): Hash-aware chatPaths, Microsoft Teams Service Design Spec, webauthn-block.ts (Superseded), PasskeyAuthenticator (Ceremony Owner), PasskeyStore (passkeys.json), rpId Registrable-Suffix Validation, Software Authenticator, Goetia Passkeys Design Spec (+3 more)

### Community 88 - "Slack Thread Open Spec"
Cohesion: 0.29
Nodes (11): Slack threads open design (with Discord addendum), Canonical Slack thread URL /client/<T>/<C>/thread/<C>-<ts>, Recipe hook pair conversationUrl / openUrl, Discord thread open (Open Thread accessory, pushState + popstate fallback), Flexpane selection rule, Learn recents URL from validated report, url lane in the open chain (after same, before anchor), validatedConversationUrl() (+3 more)

### Community 89 - "Download History"
Cohesion: 0.25
Nodes (4): Sealed persistent download history, DownloadHistoryLike, DownloadHistoryStore, DownloadRecord

### Community 91 - "Calls Off"
Cohesion: 0.36
Nodes (8): logos, muteTooltip(), ServiceTile(), callsOffLabel(), callsOffTooltip(), dayStart(), isCallsOff(), now

### Community 93 - "Check For Updates Spec"
Cohesion: 0.22
Nodes (10): Announce gate, Settings.lastNotifiedVersion, Timer-driven dismissal under reduced motion, Self-dismissing UpdateToast, shouldToast, Capture determinism via reduced motion, scripts/capture-media.mjs, Screenshots show only Goetia's own chrome (+2 more)

### Community 94 - "Check For Updates Spec (2)"
Cohesion: 0.22
Nodes (10): compareVersions, Rail gear dot, isNewer, parseLatestRelease, releaseUrl, shouldAutoRecheck, lib/update-check.ts pure layer, updatePending (+2 more)

### Community 95 - "Home Redesign And Summon Cap"
Cohesion: 0.22
Nodes (10): capBlocked picker rule, Discard replaces Dispel, HomeHero fixed left column, MAX_SUMMONED cap of 9, SummonGauge ring, trimToCap and normalize() enforcement, followLiveOrder (clean board follows silently), homeDirty / discardHomeDraft store fields (+2 more)

### Community 96 - "Unread Banners"
Cohesion: 0.31
Nodes (7): A banner for every message in an unread chat, PREVIEW_SETTLE_MS settle window, Recipe unreadBanners(doc) hook, keyOf(), previewOf(), UnreadRows, row()

### Community 97 - "Banner"
Cohesion: 0.36
Nodes (9): Accessible SVG Labeling (role=img, aria-label, title), Goetia Banner (1200x300 SVG), Ember Gradient Palette (arcA, arcB, core, word), Ember Portal Mark, Tagline: Summon every chat to one window, nothing but the chat, Theme-Resilient SVG Fallback, Goetia Wordmark, App Icon SVG (resources/icon.svg) (+1 more)

### Community 98 - "Slack Service Spec"
Cohesion: 0.28
Nodes (7): firstRunUrl and lib/start-url.ts (superseded), Slack chat-only CSS, Slack ALLOWED_HOSTS entry, Slack service (ninth service), back-affordance.ts off-chat predicate (removed), No back affordance — reload is the only way back, Slack logged-out flow stays on app.slack.com

### Community 99 - "Calls And Screen Share Spec"
Cohesion: 0.22
Nodes (9): Call URL adoption into a hardened call window, setDisplayMediaRequestHandler with the system picker, macOS call entitlements and usage descriptions, Activity log (banner log), RailReorderPrompt modal, useTileReorder commit intercept, Acknowledgement checkbox re-prompt loop, confirmPurgeAll (Home-wide sweep) (+1 more)

### Community 100 - "Downloads Spec"
Cohesion: 0.36
Nodes (9): Downloads design, DOWNLOAD_BURST_CAP (5 in 30s) falls back to Save dialog, De-duplicated save path (name (n).ext up to 99), Two modes: save to folder silently or always ask, Download banner as its own silent path, not NotificationRouter, Downloads are saved, never opened, Save Image As always asks, Downloads pane design (+1 more)

### Community 101 - "Diagnostics Pane Spec"
Cohesion: 0.33
Nodes (9): Diagnostics pane design, Diagnostics ring (DIAG_CAP, diagnostics.json), redactUrl / sanitizeDetail redaction, Diagnostics filter design, shared/diag-filter.ts search + tag chips, No Clear on Diagnostics, Settings backup design, applySettingsPatch (+1 more)

### Community 102 - "Package"
Cohesion: 0.22
Nodes (8): description, main, name, packageManager, private, productName, type, version

### Community 103 - "Discord"
Cohesion: 0.36
Nodes (9): Brand squircle notification icon system (128x128 RGBA, white glyph on brand fill), Discord notification icon (full-bleed), Discord notification icon (macOS inset variant), macOS `-mac` inset icon variant convention, Messenger notification icon (full-bleed), Messenger notification icon (macOS inset variant), Shopee notification icon (full-bleed), Shopee notification icon (macOS inset variant) (+1 more)

### Community 104 - "Badges"
Cohesion: 0.31
Nodes (4): aggregateBadges(), BadgeEntry, badgeLabel(), BadgeSummary

### Community 105 - "Shortcutspane"
Cohesion: 0.31
Nodes (8): isMac, key(), NAVIGATE, PINS, RAIL, refusalLine(), RowSpec, ShortcutsPane()

### Community 106 - "Summon"
Cohesion: 0.28
Nodes (7): comboLabel(), KEY_GLYPHS, MAC_GLYPHS, MAC_ORDER, SUMMON_COMBOS, WIN_NAMES, WIN_ORDER

### Community 107 - "Reorder Spec"
Cohesion: 0.28
Nodes (7): boardOrder(), drag(), isShell(), launch(), railOrder(), stableBox(), TWO_ENABLED

### Community 108 - "Reload Guard Spec"
Cohesion: 0.29
Nodes (8): Why the reload guard cannot trap the user, reloadAllowed reload guard, Settings loses its per-service reload button, views.reload stays unguarded, Auto-banish unused services, shouldBanish (banish-rules.ts), lastUsedAt persisted wall clock, Sleep settings move to the Services pane

### Community 109 - "Off Chat Link"
Cohesion: 0.36
Nodes (5): Off-chat links stay live — design, No recipe may inert links (pointer-events: none), offChatLinkUrl(), parse(), messenger

### Community 111 - "Slack"
Cohesion: 0.25
Nodes (8): isMuted(), Instagram DM Inbox Fixture, Instagram muted bell (IGDSAlertOffNewPanoOutline24Icon, localized aria-label), instagram-muted.html fixture (muted unread thread + unmuted unread thread), Slack recipe fixture, Mention-badge rows (2 + 1 → direct 3), Muted unread row that counts nothing, Badge-less unread channels (indirect 2)

### Community 112 - "Reordertile"
Cohesion: 0.32
Nodes (4): LIFTED, Props, ReorderTile(), RESTING

### Community 113 - "Format"
Cohesion: 0.54
Nodes (6): extensionChip(), formatBytes(), formatProgress(), inUnit(), unitFor(), UNITS

### Community 114 - "Claude"
Cohesion: 0.29
Nodes (7): Adding a service checklist, Light Sleep peeks and auto-banish, Navigation containment (ALLOWED_HOSTS, contained window), Recipe cost rules (count() cheap, report on change), How an unread count reaches you (page -> recipe -> runner -> MainState), Discord unread fixture, Discord guildsnav numberBadge markup

### Community 115 - "Loop Invariant Performance"
Cohesion: 0.29
Nodes (7): Loop-Invariant Performance Pass Plan, Diagnostics filter compiled once per filter, Drop ServiceRuntime.loading, Hoist loop-invariant work, Key interceptor stops rebuilding shortcut table per key, Recents skips write when only top row at moved, WhatsApp unread index read (dropped)

### Community 116 - "Calls And Screen Share Spec (2)"
Cohesion: 0.29
Nodes (7): buildContextMenuTemplate, Service-view native context menu, Open Link in Browser hand-off, isBlankCallPopup (about:blank popups), call-policy.ts (CALL_POPUPS / CALL_ORIGINS / isCallPopup), Inert guest popup (never commits a navigation), permissionAllowed gains call origins

### Community 117 - "Build Notification Icons"
Cohesion: 0.33
Nodes (5): LOGO_DIR, OUT_DIR, placeGlyph(), ROOT, tileSvg()

### Community 118 - "Downloads Test (2)"
Cohesion: 0.33
Nodes (5): DownloadBanner, DownloadToast, fakeHistory(), FakeSession, harness()

### Community 119 - "Prompt"
Cohesion: 0.52
Nodes (4): biometric(), hasTouchId(), ask(), identitySharePrompt()

### Community 120 - "Call Policy"
Cohesion: 0.48
Nodes (5): CALL_ORIGINS, CALL_POPUPS, CallPopupRule, isBlankCallPopup(), isCallPopup()

### Community 121 - "Layout"
Cohesion: 0.38
Nodes (3): sameBounds(), ViewBounds, RailPosition

### Community 123 - "Toast (2)"
Cohesion: 0.38
Nodes (5): api, GoetiaToastApi, Reply, Toast, Window

### Community 124 - "Picktile"
Cohesion: 0.38
Nodes (5): logos, PickTile(), Props, Props, ServiceMeta

### Community 126 - "Passkeys Spec"
Cohesion: 0.43
Nodes (5): CredentialJson, isService(), isShell(), launch(), makeProfile()

### Community 127 - "Pin Reminders Lock Spec"
Cohesion: 0.38
Nodes (5): isShell(), isToast(), launch(), pinsFile(), seedProfile()

### Community 128 - "Pins Spec"
Cohesion: 0.33
Nodes (4): horizontalOverflow(), isShell(), launch(), stableBox()

### Community 129 - "Shortcuts Spec"
Cohesion: 0.38
Nodes (3): isService(), isShell(), launch()

### Community 130 - "Code Signing And Notarization"
Cohesion: 0.33
Nodes (6): Signing prerequisites and cost, Designated requirement stability explains the keychain prompt, Turning the cookie-encryption fuse off is not an option, Open question: fuse flipping vs signing order, One-time migration cost of switching identities, Code signing and notarization (parked)

### Community 131 - "Shots D"
Cohesion: 0.33
Nodes (5): SeededSettings, ServiceId, Shot, Surface, Theme

### Community 132 - "Release"
Cohesion: 0.60
Nodes (5): die(), run(), release.sh script, skip(), step()

### Community 133 - "Notification Icons"
Cohesion: 0.53
Nodes (3): iconFileName(), resolveIcons(), ICON_DIR

### Community 134 - "Emoji Text"
Cohesion: 0.53
Nodes (3): collect(), glyph(), textWithEmoji()

### Community 135 - "Call Window Spec"
Cohesion: 0.40
Nodes (3): DiagEntry, isShell(), launch()

### Community 136 - "Lock Spec"
Cohesion: 0.40
Nodes (3): isService(), isShell(), launch()

### Community 137 - "Popups Spec"
Cohesion: 0.40
Nodes (3): isShell(), launch(), Stash

### Community 138 - "Messenger Empty Tab"
Cohesion: 0.50
Nodes (5): Messenger THREAD_LINK scoping and empty-list zero, Messenger empty Unread tab fixture, MWThreadListNullState empty row, Messenger thread list fixture, Messenger shared link card fixture

### Community 139 - "Waking Light"
Cohesion: 0.60
Nodes (5): Waking cover (dark), Waking cover (light), Waking cover, Waking loading page, loading.html CSP meta

### Community 140 - "Security Performance Hardenin"
Cohesion: 0.40
Nodes (5): facebookAppId Param-Pollution Refusal, Display-Media Confirm Fallback, IPC Handler Crash-Proofing, Security & Performance Hardening Plan (2026-09-02 Audit), sanitizeBanner

### Community 141 - "Release Workflow Spec"
Cohesion: 0.60
Nodes (5): electron-builder keeps publish: null, Release Workflow Design, Tag-push matrix build to GitHub Release, Tag ↔ package.json version guard, Unsigned builds

### Community 142 - "Zoom Signout And Recents Desi"
Cohesion: 0.40
Nodes (5): Add to Dictionary is per service, Zoom, sign-out and recents design (v0.9), Per-service zoom (View menu), Sign out (purge a login), Sign-out moves to Settings → Services

### Community 143 - "Login Purge Spec"
Cohesion: 0.40
Nodes (5): Auto-banish sweep step and applyDisabledChange, --danger color token, Login purge (rename of sign out), Purge and banish are orthogonal axes, Banish on the tile menu

### Community 144 - "Slack Mac"
Cohesion: 0.50
Nodes (5): Slack macOS Notification Icon, Per-Service Notification Identity, Platform-Suffixed Notification Icon Variant (-mac), Slack Octothorpe Brand Mark (white on aubergine), Squircle App-Icon Treatment

### Community 145 - "Teams Mac"
Cohesion: 0.60
Nodes (5): macOS Notification Icon Variant, Microsoft Teams, Goetia Notification Icon Assets, Teams Logo Mark (T tile with person silhouette), Teams macOS Notification Icon

### Community 146 - "Tiktok (2)"
Cohesion: 0.70
Nodes (5): TikTok Notification Icon (default/Windows-Linux), TikTok Notification Icon (macOS variant), Platform-suffixed notification icon variant convention, TikTok Logo Mark (renderer SVG), Monochrome white glyph logo style (no brand fill)

### Community 147 - "Banner Title"
Cohesion: 0.50
Nodes (3): BannerParts, SLACK_TITLES, splitBannerTitle()

### Community 148 - "Lock Rules"
Cohesion: 0.70
Nodes (3): passcodeAcceptable(), redactBanner(), unlockDelay()

### Community 150 - "Open Reply"
Cohesion: 0.70
Nodes (3): LANES, learnedUrl(), parseOpenReply()

### Community 152 - "Title"
Cohesion: 0.50
Nodes (3): unreadFromTitle(), countWhatsAppChats(), Title-parsed count as IndexedDB fallback (no page IDB under test)

### Community 154 - "Download Filter"
Cohesion: 0.80
Nodes (3): fold(), matchesDownloadQuery(), normalizeDownloadQuery()

### Community 155 - "Purge Copy"
Cohesion: 0.60
Nodes (3): purgeAllCopy(), PurgeCopy, purgeLoginCopy()

### Community 157 - "Pin Reminders Spec"
Cohesion: 0.60
Nodes (3): isShell(), isToast(), launch()

### Community 158 - "Restart Spec"
Cohesion: 0.50
Nodes (3): isShell(), launch(), TWO_ENABLED

### Community 159 - "Settings Backup Spec"
Cohesion: 0.50
Nodes (3): isShell(), launch(), ONLY_ZALO

### Community 160 - "Rebindable Shortcuts Spec"
Cohesion: 0.83
Nodes (4): Rebindable shortcuts design, REBINDABLE eight chords + resolveAccelerators, lib/shortcut-rules.ts validation, ShortcutRecorder (main-side)

### Community 161 - "Tray Win"
Cohesion: 0.50
Nodes (4): Goetia, Goetia Windows Tray Icon, Goetia macOS Template Tray Icon, Windows System Tray

### Community 162 - "Instagram Mac"
Cohesion: 0.83
Nodes (4): Flat White Camera Glyph on Crimson Squircle, Instagram macOS Notification Icon, Instagram Service Visual Identity, Per-Platform Notification Icon Variant Convention

### Community 163 - "Teams"
Cohesion: 0.67
Nodes (4): Microsoft Teams (service), Notification Icon Asset Set, Teams Logo Mark (T glyph and person silhouette), Teams Notification Icon

### Community 169 - "Teams (2)"
Cohesion: 0.83
Nodes (4): Microsoft Teams, Monochrome Glyph Mark (white fill, 24x24 viewBox), Service Rail Tile Icon, Microsoft Teams Logo (SVG asset)

### Community 171 - "Banish Spec"
Cohesion: 0.67
Nodes (3): DISABLED, isShell(), launch()

### Community 175 - "Release Body"
Cohesion: 0.67
Nodes (3): First-launch gate walkthrough, Installer checksum and attestation verification, Release notes preamble

### Community 176 - "Instagram Chat Service Spec"
Cohesion: 0.67
Nodes (3): TikTok synthNotification, Instagram synthNotification, meta-unread.ts shared Meta heuristics

### Community 177 - "Summon Hotkey Spec"
Cohesion: 0.67
Nodes (3): SUMMON_COMBOS curated list, Summon hotkey (global shortcut), summonHotkeyOk (no silent failure)

### Community 178 - "Slack (2)"
Cohesion: 1.00
Nodes (3): Per-Service Notification Icon Asset Convention, Slack Brand Glyph (four-lozenge octothorpe), Slack Notification Icon (slack.png)

### Community 179 - "Traytemplate"
Cohesion: 0.67
Nodes (3): Ember Portal Mono Design Motif, macOS Template Image Convention (Black + Alpha), Goetia Tray Icon (macOS Template)

### Community 185 - "Index"
Cohesion: 0.67
Nodes (3): Shell CSP meta policy (index.html), #root mount point + /src/main.tsx module entry, Shell window HTML document (index.html)

### Community 186 - "Instagram"
Cohesion: 1.00
Nodes (3): Accessible SVG Labeling (role=img + <title>), Instagram Logo Glyph (rail icon asset), Monochrome 24x24 Service Logo Convention

## Ambiguous Edges - Review These
- `Telegram Notification Icon (blue rounded-square badge, white circle, paper-plane glyph, full bleed)` → `Zalo Notification Icon (blue rounded-square badge, white 'Zalo' wordmark, full bleed)`  [AMBIGUOUS]
  resources/notification-icons/zalo.png · relation: semantically_similar_to
- `Platform-suffixed notification icon variant convention` → `Monochrome white glyph logo style (no brand fill)`  [AMBIGUOUS]
  src/renderer/src/assets/logos/tiktok.svg · relation: conceptually_related_to
- `Monochrome Glyph Mark (white fill, 24x24 viewBox)` → `Service Rail Tile Icon`  [AMBIGUOUS]
  src/renderer/src/assets/logos/teams.svg · relation: rationale_for

## Knowledge Gaps
- **419 isolated node(s):** `target`, `module`, `moduleResolution`, `ES2022`, `DOM` (+414 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **69 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `Telegram Notification Icon (blue rounded-square badge, white circle, paper-plane glyph, full bleed)` and `Zalo Notification Icon (blue rounded-square badge, white 'Zalo' wordmark, full bleed)`?**
  _Edge tagged AMBIGUOUS (relation: semantically_similar_to) - confidence is low._
- **What is the exact relationship between `Platform-suffixed notification icon variant convention` and `Monochrome white glyph logo style (no brand fill)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Monochrome Glyph Mark (white fill, 24x24 viewBox)` and `Service Rail Tile Icon`?**
  _Edge tagged AMBIGUOUS (relation: rationale_for) - confidence is low._
- **Why does `ServiceId` connect `Service View Manager` to `Passkey Records`, `Activation & Open Lanes`, `Passkey Authenticator & Codec`, `Update Check & Wake Rules`, `Messenger Calls-Off Notice`, `Diagnostics Ring`, `Banner Auto-Clear`, `Notification Icons`, `Recent Conversations & Walk`, `Recipe Runner`, `App Lock Controller`, `Activation & Hibernation Rules`, `Download Toast Layer`, `Banish & Mute Rules`, `Sealed Stores`, `Banner Title`, `Shared Facebook Identity`, `Notification Throttle`, `Downloads Pane`, `IPC Sender Policy & Loading`, `Guarded Actions Design`, `Pin Reminders Design`, `Messenger Photo Zoom`, `In-Page Conversation Open`, `Navigation & Call Policy`, `Discord Recipe`, `Pinned Band UI`, `Passkeys Pane`, `Navigation Audit`, `Facebook Identity Design`, `Download Rules`, `Home Staging Logic`, `Download Manager Actions`, `Quick Switcher`, `View Windows & Sessions`, `Hibernation Controller`, `Notification Rules`, `Reorder`, `Reminder Announcement`, `Wake Captions`, `Download Item Shape`, `Mute Timer`, `Download Manager`, `Crash Resilience`, `Pin Rules`, `Light Sleep And Notification`, `Download History`, `Stale Notes`, `Reordertile`, `Downloads Test (2)`, `Call Policy`, `Layout`, `Picktile`?**
  _High betweenness centrality (0.147) - this node is a cross-community bridge._
- **Why does `Light Sleep peeks and auto-banish` connect `Claude` to `Release Pipeline`, `Engineering Guardrails`, `Wake Captions`, `Guarded Actions Design`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **Why does `Five load kinds (wake, reload, restart, purge, hand-back)` connect `Wake Captions` to `Claude`, `Crash Resilience`?**
  _High betweenness centrality (0.075) - this node is a cross-community bridge._
- **Are the 8 inferred relationships involving `registerIpcHandlers()` (e.g. with `.ids()` and `.enabled()`) actually correct?**
  _`registerIpcHandlers()` has 8 INFERRED edges - model-reasoned connections that need verification._