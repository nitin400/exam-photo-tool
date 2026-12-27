# Test on a real phone

Claude tested the site in Chrome on the computer, set to a phone's screen size
and touch. That is not the same as a real phone. Please try one Android phone
and one iPhone. It takes about 10 minutes per phone.

## 1. Open the site on the phone

The easy way: open the public website on the phone.

https://exam-photo-tool.examsphotosresize.workers.dev

To test a change before you publish it, use the computer instead. The phone and
the computer must then be on the **same home Wi-Fi**.

1. Open a terminal in the project folder and run `npm run phone`.
2. Windows may ask about the firewall. Allow **Private networks** only.
3. The terminal shows an address after the word "Network", such as
   `http://192.168.1.5:4322/`. Type it into the phone's browser, with `http://`.
4. When you finish, press **Ctrl + C** in the terminal. That closes the site.

While it runs, anyone on the same Wi-Fi can open the site. They cannot see your
pictures, because those stay on the phone. Still, do not use public Wi-Fi.

If the phone cannot open the address, the usual reasons are: a different Wi-Fi,
a guest Wi-Fi, a VPN on the phone, or the firewall question answered with "No".

## 2. Try these

Use Chrome on Android and Safari on the iPhone.

| No. | Do this | It should |
|---|---|---|
| 1 | Open **SSC**. Press **Take a picture** and photograph a signature | Open the back camera, then show the picture the right way up |
| 2 | Drag the corners of the frame with one finger | Move the corner. The page itself should not move |
| 3 | Press **Make my file** | Finish in a few seconds |
| 4 | Press **Download signature.jpg** | Save the file. Find it in Files or Downloads and open it |
| 5 | Open **UPSC**. Press **Choose a picture** and pick a photo from the gallery | Open it. On the iPhone, note any message about "HEIC" |
| 6 | Make the photo, download it, then press **Next: Signature** | Move to the signature step |
| 7 | Read the SSC page from top to bottom | Be easy to read without zooming |
| 8 | Open **UPSC** and pick a photo of a person standing further away | Put the frame around the face by itself |
| 9 | Use a photo with a coloured or busy background. Under **Which background?**, choose plain white | Finish in a few seconds. Then look closely at the hair and ears |
| 10 | Press **हिन्दी** or **मराठी** at the top | Show the same page in that language, with natural, correct words |
| 11 | Press the moon or sun at the top | Switch between day and night. Everything should stay easy to read |
| 12 | On the home page, press **Custom size**. Type your own KB and ratio, and make a file | Show the new size while you type. The file has the KB you typed |
| 13 | On the result, change only the **Largest** KB | Make the file again by itself, with the same picture |
| 14 | Open a few pages and press some buttons | Move softly and quickly. Nothing should feel slow |
| 15 | Send the public address to yourself on WhatsApp | Show a picture and a title next to the link |

Numbers 8 to 10 are new since 26 December 2026, and numbers 11 to 15 since 27 December 2026.

## Results

| Date | Phone and browser | Result |
|---|---|---|
| 27 December 2026 | Your Android phone | The short test worked: a UPSC photo, an SSC signature and a custom size |

## 3. Tell Claude

- The phone's model, and which browser you used
- Which numbers failed, and what you saw. A screenshot helps, but **cover any
  real face or signature** first
- Anything that was slow, confusing or hard to press
- Any wrong warning, for example "Looks blurred" on a sharp picture
- Any Hindi or Marathi word that sounds wrong, and what you would say instead
