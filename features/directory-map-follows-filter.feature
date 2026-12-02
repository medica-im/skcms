@directory-page
Feature: The address book's map frames the entries it lists

  On the map view, choosing a category (or a commune, a facility, a tag) changes
  which entries are listed, and the markers follow. The camera did not: it was
  computed once, when the map was mounted, so after narrowing the list the map
  stayed zoomed out over places that no longer had a marker, and after widening
  it a new marker could sit outside the frame. The reader had to pan and zoom to
  find what the filter had just shown them.

  The map is one component shared by every directory, so this is written once,
  against the address book of the site under test; tests/sites covers the same
  rule on each tenant's own directory pages.

  Background:
    Given an entry of my own is in the address book, far from all the others

  Rule: Narrowing the list zooms the map in on what is left

    Scenario: A category the far entry does not have centres the map on the entries left
      When I open the address book on the map
      Then every marker is in the frame of the map
      When I choose a category the far entry does not have
      Then the markers left are in the middle of the map

  Rule: Widening the list brings every marker back into the frame

    Scenario: Clearing the category frames the far entry again
      When I open the address book on the map
      And I choose a category the far entry does not have
      And I clear the category
      Then every marker is in the frame of the map
