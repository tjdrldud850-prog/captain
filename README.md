# Captain

**No receipt, no exit.** Captain stands in front of your website and checks that data on its way out belongs to the person who is signed in. If it doesn't, it isn't released.

[한국어 설명](README.ko.md)

![Captain's control page after stopping a theft in the demo shop](docs/panel.png)

Most defences watch the way in. But many leaks look like normal requests: a signed-in customer changes `/orders/107` to `/orders/108` and gets a stranger's order (this hole is called IDOR or BOLA). Shops solved this long ago with a gate at the exit. Captain is that gate.

> Early version (0.1). Use a test copy of your site first, and run Watch before Guard. Captain is an extra layer. It does not replace fixing the hole in your code.

## Try it

You need Node.js 18.17 or later. There is nothing else to install.

```sh
node app.mjs
```

Open http://127.0.0.1:8640 and choose **Try it on a fake shop first**. Steal something with Captain off, turn it on, and try again.

## Use it on your site

1. Enter your site's address.
2. Browse as two test customers, and as staff if you have staff pages. Captain learns which field says who owns each page.
3. Answer yes or no to "May other people see this page?"
4. Choose **Watch** for about a week, then **Guard**.

Visitors must reach your site through Captain's gate (port 8650), and your site's own port must not be reachable from outside. Otherwise people can walk around it.

| Option | Meaning |
|---|---|
| `--gate 8650` / `--panel 8640` | Ports. The control page only ever opens on your own computer. |
| `--listen 0.0.0.0` | Let other machines reach the gate |
| `--behind-proxy` | Another server, such as nginx, is in front and sets `X-Forwarded-For`. Use it only then, because visitors could otherwise fake their address. |
| `--log block.log` | One line per catch, with the IP address, for tools like Fail2ban |
| `--config captain.json` | Where learned rules are kept |

## How it decides

- **Owner:** the page names an owner, and it must match the signed-in person. Captain asks your site who that is, using the visitor's own session.
- **Receipt:** if the page names no owner, its number must appear in that person's own list.
- **Unknown door:** a personal page Captain never learned, opened by number, is held. Pages that look the same without signing in pass.
- **Changes:** before passing on an edit or delete, Captain checks that the item belongs to the visitor.
- **Lock:** five different catches in ten minutes lock personal pages and edits for that signed-in person for ten minutes. Visitors who aren't signed in are never locked, because many can share one address. Each theft is still stopped on its own.

Rules and logs hold page addresses and field names, not customer data. The optional log file also holds IP addresses.

## Test results

We wrote these tests ourselves, so treat them as a start, not as proof.

| Site | Theft attempts that leaked, off → on | Normal requests that passed |
|---|---|---|
| WooCommerce with a deliberately careless invoice plugin | 17 of 24 → 0 | 52 of 52 |
| OWASP Juice Shop | 5 of 8 → 0 | 51 of 51 |
| VAmPI | 2 of 2 → 0 | 8 of 8 |
| Four small fake sites | 29 of 29 → 0 | 165 of 165 |

Another, hostile shop throws 41 tricks at Captain. One still works: see the first point below.

`sh check.sh` runs the local tests, and ends with that one known leak. With Docker, `lab/up.sh` starts the third-party sites without internet access, and `sh check.sh all` includes them. `lab/down.sh` removes them.

## What it can't do yet

- Someone who already knows a phone number can look up one or two people on a page that allows it. The third is stopped.
- Contact details can leak one at a time from a hole in a public page, up to four before Captain stops it.
- An unknown page that needs no sign-in is only checked for emails, Korean mobile numbers and Korean resident numbers. A leaked street address would pass.
- Things two people may both see, such as a gift order, are stopped unless your test customers opened one.
- It can't see inside images, PDFs or zip files.
- WebSockets don't work through it. Streaming and very large downloads (over 20 MB) fail.
- It talks to your site over http. Handle https in front of it.
- GraphQL has not been tested.
- It asks your site extra questions, so personal pages cause more than one request.

## When one gets hit, the rest don't

Captain gets stronger with every attack it takes. When someone reports a way through, we fix Captain and add that attack to the tests. Anyone who updates is safe from the same trick.

That is how it grew. On its first day, 20 of 31 attacks got through, and each one led to a fix. Raise your own Captain the same way:

1. Attack Captain on a test site. Only attack sites you own or have permission to test.
2. If something gets through, add that attack to `attack.mjs`.
3. Fix Captain and run `sh check.sh` to make sure it still stops everything it stopped before.

You can keep your changes to yourself. If you'd like to share, open an [issue](https://github.com/tjdrldud850-prog/captain/issues) or a pull request. You don't need a fix; a description of the attack is enough. Describe only the method, and leave out real site addresses and customer data.

## License

MIT
