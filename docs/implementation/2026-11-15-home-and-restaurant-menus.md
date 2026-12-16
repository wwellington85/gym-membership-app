# Home hierarchy and restaurant menus

Home now follows a task-focused order: compact welcome, membership/card access, restaurant menus and bookings shortcuts, relevant next-booking/gift updates, bookable experiences, compact visit progress, and an eligible pass invitation. The full plan carousel, four-row discount list and generic property gallery have been removed from Home. Full benefits remain in Benefits and plan details remain on the access page. Monthly members, including complimentary and scheduled monthly passes, receive no upgrade offer.

The membership summary uses the same highest-current-product selection as the premium card. It shows the actual restaurant discount only when positive. Free members see a short points message; inactive accounts receive assistance language. Upcoming access remains explicitly scheduled. Home updates filter all service-client queries to the signed-in member; bookings must be confirmed and in the future, and rewards must be available before their expiration cutoff. An independent update lookup failure leaves the other update available and surfaces a link to the full pages.

“Book an experience” replaces “Make a day of it.” Cards explicitly say “Cabana rentals,” “Four hours by the pool,” and “Private beach dinner for two,” with availability actions. The Starlight detail introduction also states that it is a private beach dinner for two. Rewards/rankings links wrap with a proper gap. Achievement detail is available on visit history and rankings. The property photos now support the restaurant menu header and an Around Travellers guide linked from Benefits.

## Restaurant menus

Home → Restaurant menus opens `/member/dining`, with Breakfast, Lunch and Dinner selectors and category links. The existing four bottom-navigation destinations remain unchanged. The restaurant's ordinary dinner menu is separate from the Starlight booking menu.

The server reads `lib/dining/snapshot.json`. The initial snapshot contains 26 breakfast entries, 27 lunch entries and 26 dinner entries, including drinks and sides where offered. Prices, variants, explicit vegetarian markers, seasonal restrictions, accompaniments and footer notes come from the restaurant’s published [breakfast](https://tbr.travel/breakfast-menu/), [lunch](https://tbr.travel/lunch-menu/) and [dinner](https://tbr.travel/dinner-menu/) menus. Listing an item means it is offered subject to its published notes. Set its available flag to false to show “Currently unavailable.”

**Interim updates.** Restaurant staff continue to approve changes once through the existing website workflow. Until both clients share the CMS, the Club maintainer refreshes the snapshot from the approved publication, reviews the item and price differences, and runs the dining test before releasing it. The snapshot can lag that release.

**CMS handoff.** The [website redesign brief](https://app.notion.com/p/3ea839512ddb817d8807e7eb0ef52098) proposes Menu, Menu Section and Menu Item records, including currency, dietary notes, ordering and availability. Once the website team confirms the published dataset and read contract, have both clients consume those records. Map the published projection to RestaurantMenu in the server adapter, verify all three meals against the snapshot, then retire the manual refresh. Keep preview credentials and drafts outside the member client.

## Typography

Archivo remains the production typeface throughout the app, with a lighter welcome heading and clearer hierarchy. A side-by-side local preview uses the actual updated Home component with example data to compare the Archivo layout with Newsreader on only the welcome and experience headings. The Newsreader subset is embedded only in that preview; it adds no production font request. The typeface decision can be made from this concrete comparison.

## Validation

Tests cover Home order and member-type behavior, native menu page rendering, prices, published notes, member access and allowlisted meal selection, and ownership/time/status filters on Home updates. Existing access, booking, reward, card, staff and payment checks continue to run. No account, points, payment or booking data is mutated by this change. Real-phone visual review remains manual.
