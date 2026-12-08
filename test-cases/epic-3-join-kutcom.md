# Epic 3: Join an existing Kutcom (test cases)

Source: `docs/USER_STORIES_MOBILEWRIGHT.md` (US-3.1 to US-3.3), checked against the app code
(`select_kutcom_address_screen.dart`, `house_details_screen_*`, `kutcom_invitation/`).
Platform: Android emulator, dev backend (OTP 1111 for any number). GPS fixed at Hyderabad (78.4867, 17.3850).

## Test data

| Name | What | How we get it |
|---|---|---|
| **Creator A** | Owns an existing Kutcom "QA <X> Residency" at the GPS point, house `12A` | Created by the test's setup (Epic 2 flow), or the Kutcom created earlier by `TEST_USER_PHONE` |
| **Joiner B** | New user, no Kutcom, 3 free slots | `randomMobile()` + `randomName()` signup |
| **Invitee C** | New user whose number Creator A invites | Random number seeded as a contact on the emulator ("QA Invitee …"), then signed up |
| House numbers | `12A` (taken by A), `B-7` (new), random `QA<4 digits>` | Generated |

Expected strings below are the app's English strings. ⚠ marks behaviour still to be confirmed on the device.

---

## US-3.1 Join a nearby Kutcom

| ID | Type | Title | Steps | Expected result |
|---|---|---|---|---|
| TC-3.1.01 | Positive | Nearby list shows the existing Kutcom | Joiner B: Tuds tab → Create/Join Kutcom → I Understand → Confirm location | "Join near by Kutcom or Create a new Kutcom". "Nearby Kutcoms" lists Creator A's Kutcom with "{distance} away", a "Houses" count and a "Join Kutcom" button |
| TC-3.1.02 | Positive | Kutcom preview opens from the list | Tap "Join Kutcom" on A's card | Kutcom profile preview of A's Kutcom with **Back** and **Join** buttons at the bottom |
| TC-3.1.03 | Positive | **Join with a new house number (main flow)** | Preview → Join → "House Details" → type `B-7` → Confirm | Lands on Home → Tuds tab of A's Kutcom. Welcome dialog: "You have successfully joined {kutcomName}" → "Continue to Kutcom" → Kutcom home with the Kutcom name in the header |
| TC-3.1.04 | Positive | Joined Kutcom survives an app restart | After TC-3.1.03, kill and relaunch the app | Tuds tab opens on A's Kutcom, not "Welcome To Tudchat" |
| TC-3.1.05 | Positive | Slot is used | After TC-3.1.03: Tuds → Create/Join Kutcom (or hamburger → Kutcom slots) | One of the 3 free slots now shows A's Kutcom |
| TC-3.1.06 | Negative | Back on the preview doesn't join | Preview → Back | Returns to the nearby list. Tuds tab still shows the no-Kutcom state |
| TC-3.1.07 | Negative | Empty house number | House Details → Confirm with the field empty | "House number is required" (⚠ may be hidden from automation, same as Epic 2). Stays on House Details, not joined |
| TC-3.1.08 | Negative | House number already taken | House Details → `12A` (A's house) → Confirm | Error dialog ("House already exists in this Kutcom." or the backend's message) → OK. Stays on House Details, not joined |
| TC-3.1.09 | Negative | Back from House Details | House Details → system Back | Returns to the list or preview. Not joined |
| TC-3.1.10 | Edge | Whitespace-only house number | Type `"   "` → Confirm | Treated as empty: "House number is required", not joined |
| TC-3.1.11 | Edge | Long and special-character house numbers | Type 30+ characters; then `A/12-#3` | Input is capped or filtered, or a clear error shows. No crash. ⚠ Record what actually happens |
| TC-3.1.12 | Edge | Same house number in different case | Type `12a` when `12A` exists | ⚠ Record whether it's treated as a duplicate |
| TC-3.1.13 | Negative | No Kutcoms nearby | Set GPS to an empty spot (e.g. 0.0, 0.0 or the middle of a lake) → reach the nearby screen | "No nearby Kutcoms found". Only "Create a New Kutcom" is offered |
| TC-3.1.14 | Negative | Location search with no result | Select Kutcom Location → search `zzqqxx123` | "No places found. Try a different search." |
| TC-3.1.15 | Negative | Creator can't join their own Kutcom again | Creator A → Create/Join → nearby list → Join own Kutcom → any house number → Confirm | Blocked: own Kutcom isn't joinable, or the backend says "You already have a house in this Kutcom." Slot count unchanged |
| TC-3.1.16 | Negative | Free slots full → free-limit dialog | User with 3 Kutcoms → Join Kutcom on a 4th | Free-limit dialog "To join your 4th Kutcom, a paid Kutcom is required". Cancelling doesn't join. **Costly to set up (3 Kutcoms); run on demand only** |
| TC-3.1.17 | Edge | Double-tap Confirm | House Details → type a valid number → tap Confirm twice quickly | Joined only once. One house created, no duplicate error |

## US-3.2 Accept a Kutcom invitation

Setup: Creator A invites Invitee C's number (Kutcom home → "Invite your neighbours" → pick "QA Invitee …"). Then C signs up.

| ID | Type | Title | Steps | Expected result |
|---|---|---|---|---|
| TC-3.2.01 | Positive | Invitee sees the pending invitation | C signs up → Home | "Pending Invitation" FAB and/or banner "You have a pending Kutcom invitation. Tap to view." |
| TC-3.2.02 | Positive | Invitations list | Tap "Pending Invitation" | "Invitations" screen with a "Kutcom Invitation" card: "{A} invited you to join {kutcomCode}" |
| TC-3.2.03 | Positive | **Accept → create household → joined (main flow)** | Click to View → Accept → "Create your household to complete joining the Kutcom" → house `C-1` → Confirm | Welcome → "Get Started" / "Continue to Kutcom" → Tuds tab of A's Kutcom |
| TC-3.2.04 | Positive | Add a suggested Tud while accepting | On the household screen under "Tud Suggestions" tap "Add to TudBook" | Button changes to "Added" |
| TC-3.2.05 | Positive | Creator sees the acceptance | Log back in as A → Kutcom home / notifications | ⚠ C shown as a member, or an "accepted" notice |
| TC-3.2.06 | Negative | Decline with a reason | Click to View → Decline → "Report for Declining" → pick a reason → Confirm | "Invitation declined". Card removed. Still no Kutcom |
| TC-3.2.07 | Negative | Cancel the decline dialog | Decline → close/cancel the reason dialog | Invitation still pending |
| TC-3.2.08 | Negative | Report as spam | Click to View → Report → "Report Spam" → Confirm | "Invitation reported as spam". Card gone for good |
| TC-3.2.09 | Negative | Accept, then empty or taken house number | Accept → Confirm with the field empty; then `12A` | Required error / duplicate error. Not joined |
| TC-3.2.10 | Negative | Invitation withdrawn by the creator | A cancels C's invitation ("Cancel Invitation") → C opens it | "This invitation is no longer available." |
| TC-3.2.11 | Edge | Re-invite after decline | A invites C again after TC-3.2.06 | ⚠ New invitation shows, or A sees "Invite Blocked"/"Already Invited" |

## US-3.3 Accept a house invitation

Setup: Creator A → house settings → "Add House Members" → invites C's number.

| ID | Type | Title | Steps | Expected result |
|---|---|---|---|---|
| TC-3.3.01 | Positive | **Accept a house invitation** | C → Invitations → "House Invitation" card → Click to View | Dialog shows "Your House Address" and "Your House Members are" |
| TC-3.3.02 | Positive | Accept | Tap Accept | "House invitation accepted". House welcome "Welcome to the …" → "Continue to {kutcomName} Kutcom" → Home |
| TC-3.3.03 | Negative | Decline | Click to View → Decline | Snackbar "House invitation declined". Card removed |
| TC-3.3.04 | Negative | Already in another house | C already has a house (e.g. after TC-3.1.03) → open the house invitation | "You need to quit your current House before joining the new House". Accept blocked |
| TC-3.3.05 | Negative | Invitation no longer valid | A cancels → C opens it | "This invitation is no longer available." |

---

## Proposed automation order

1. **Script now (high value, one Joiner each run):** TC-3.1.01, 02, 06, 07, 09, 08, 03, 04 as one flow (negatives first, then the join), plus TC-3.1.13, 3.1.14, 3.1.15.
2. **Next:** US-3.2 invitation flow (3.2.01–03, 06, 08, 09). Needs Creator A to invite a seeded contact, then sign up that number on the same emulator (log out and in).
3. **Then:** US-3.3 house invitation.
4. **On demand / manual:** TC-3.1.16 (needs 3 Kutcoms), 3.1.11, 3.1.12, 3.2.05, 3.2.11 (record actual behaviour first).
