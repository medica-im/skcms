@directory-page
Feature: An entry's card in the address book is a link to the entry

  Each card in the list used to be a div that called goto() when clicked: it looked clickable but
  was not a link. A new tab, a middle click, the keyboard and a screen reader all found nothing,
  and a click on the card's own phone number or facility link also fired the card's goto, so the
  visitor went to the entry as well as to where the control leads.

  The entry's name is now the one real link, and it stretches over the whole card (the stretched
  link: the card is positioned, and the link's ::after covers it). A click anywhere on the card
  opens the entry, and it is still a link. The controls the card holds, the phone number and the
  facility, rise above that cover and keep their own destinations.

  The entry's name stays the link's name for a screen reader, and the card carries no other link
  to the entry.

  Background:
    Given an entry of my own with a phone number is in the address book

  Scenario: The card is one link to the entry, and keeps its own controls
    When I open the address book
    Then the card of that entry has one link to the entry, named after it
    And the card of that entry still links to its phone number and its facility

  Scenario: Clicking anywhere on the card opens the entry
    When I open the address book
    And I click the type of that entry in its card
    Then that entry's page opens

  Scenario: On a phone, the end of the card opens the entry too
    Given I browse on a phone
    When I open the address book
    And I click the bottom right corner of that entry's card
    Then that entry's page opens

  Scenario: The phone number keeps its own destination
    When I open the address book
    And I click the phone number in that entry's card
    Then I am still on the address book

  Scenario: The facility opens the facility, not the entry
    When I open the address book
    And I click the facility in that entry's card
    Then the facility's page opens

  Scenario: The entry opens from the keyboard
    When I open the address book
    And I reach the link of that entry with the keyboard and press Enter
    Then that entry's page opens
