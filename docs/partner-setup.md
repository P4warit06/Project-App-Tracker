# Setup guide for the person who shares

This is for you, the **sender**. You decide what is shared, and you can stop at any time without
the other person getting an alert.

## What the other person sees

| Source | They see | They do not see |
|---|---|---|
| Status | The button you tap and your note | |
| LINE | Your messages in the one group you link, first 140 characters | Your private chats, or messages from anyone else |
| Place | "Arrived" or "Left" and the name you typed | A map, an address or coordinates |
| TikTok | When you opened and closed it | What you watched, liked or reposted |
| Roblox | When you started and stopped, and the game you typed | Anything from your account |

Every source starts off. Updates disappear after 7 days. Whoever manages the app's database can
read stored updates there, so delete anything you do not want kept.

## First sign-in

1. Open the app and sign in.
2. Under **Change password**, choose a password only you know. This signs out every other device.
3. Under **What you share**, switch on only what you are comfortable with.

You can stop here and just tap a status when you want to. Everything below is optional.

## Shortcuts for Roblox, TikTok and Place

These use Apple's [Shortcuts app](https://support.apple.com/guide/shortcuts/welcome/ios) on your
own iPhone. Menu names can differ slightly between iOS versions.

1. In the app, under **Connected now**, tap **Create token** and copy it. Treat it like a
   password: anyone who has it can post as you.
2. In Shortcuts, open **Automation**, tap **+** and choose a trigger from the table.
3. Choose **Run Immediately**. Leave **Notify When Run** on, so you always see when something is
   sent.
4. Start with a new blank automation. For Roblox you can first add **Ask for Input** with the
   question "Which game?".
5. Add **Get Contents of URL** and open its options:
   - **URL:** the address shown in the app
   - **Method:** POST
   - **Headers:** `x-ingest-token`, with your token as the value
   - **Request Body:** JSON, with the text fields from the table

| Trigger | `source` | `type` | `note` (optional) |
|---|---|---|---|
| App > Roblox > Is Opened | `roblox` | `playing` | The answer to "Which game?" |
| App > Roblox > Is Closed | `roblox` | `stopped` | |
| App > TikTok > Is Opened | `tiktok` | `opened` | |
| App > TikTok > Is Closed | `tiktok` | `closed` | |
| Arrive, then a place | `place` | `arrived` | A name such as School |
| Leave, then a place | `place` | `left` | The same name |

The token works for 30 days. Tap **Renew 30 days** to keep it, or do nothing and it stops.

## LINE

This needs a LINE group with the two of you and the app's bot. The bot is visible in the member
list, and everyone in the group can see it is there.

1. Under **Connected now**, tap **Create link code**.
2. Within 10 minutes, send the text you are shown, such as `link 0123456789ab`, in that group.
3. Go back to the app. It now says "Linked".
4. Switch on **LINE** under **What you share**.

If you unsend a message in LINE, it is deleted from the app too.

## Stopping

- **One source:** switch it off. The other person stops seeing it, including older updates.
- **Everything for now:** tap **Pause all**.
- **Everything for good:** tap **Delete all**. This erases your updates, token and LINE link. You
  can then delete the automations in Shortcuts.

To check nothing is connected without your knowledge, look at **Connected now** in the app and
the **Automation** tab in Shortcuts.
