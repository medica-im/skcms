Feature: A directory chooses what its cards show of the place of an entry

  A card in a directory's list shows either a link to the entry's facility or
  its full address, and the full address may carry map buttons (Google Maps,
  OpenStreetMap).

  The choice belongs to the directory, not to the type of the organization that
  runs the site. It used to follow the organization's category — the address on
  a CPTS site, a link anywhere else — which left a CPTS unable to have a
  directory of links, and a maison de santé unable to have one of addresses. A
  sibling directory (Lyon 3's mental health directory) has its own, because its
  cards are read in another place, by other people.

  Administrators change it as superusers do, from the directory's page in
  "Annuaires": it is presentation, with nothing to hide or expose. What decides
  who sees a directory (the minimum role, the owner's entry) stays superusers'.

  The map buttons make sense only on a full address, so their switch is offered
  only then. The buttons themselves need coordinates, which the worker sites do
  not hold; they are tested in a mounted card
  (src/lib/components/Directory/Entry.svelte.test.ts). The refusals and the
  scope per directory are tested in backend pytest
  (tests/api/test_directory_card_display.py); this file covers what a person
  sees.

  Rule: An administrator chooses between a link and the address

    Scenario: A directory of links shows no address
      Given this site's directory shows a link on its cards
      When I look at the directory page
      Then the cards link to the place

    Scenario: Choosing the full address puts it on the cards
      Given this site's directory shows a link on its cards
      And I am signed in with the role "administrator"
      When I open the directories page
      And I open this site's directory page
      And I choose the full address for the cards
      And I look at the directory page
      Then the cards show the address

    Scenario: Choosing the link takes it off again
      Given this site's directory shows the full address on its cards
      And I am signed in with the role "administrator"
      When I open the directories page
      And I open this site's directory page
      And I choose the link for the cards
      And I look at the directory page
      Then the cards link to the place

  Rule: The map buttons are offered with the full address only

    Scenario: The switch is not offered while the cards show a link
      Given this site's directory shows a link on its cards
      And I am signed in with the role "administrator"
      When I open the directories page
      And I open this site's directory page
      Then the switch for the map buttons is not offered

    Scenario: The switch appears with the full address
      Given this site's directory shows a link on its cards
      And I am signed in with the role "administrator"
      When I open the directories page
      And I open this site's directory page
      And I choose the full address for the cards
      Then the switch for the map buttons is offered
