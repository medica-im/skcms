Feature: A page carries only the entries it shows

  Every page of a site used to carry the whole directory in its HTML: every
  member's name, address, phones and photo, for the page to pick from. A search
  engine reads all of it. For an entry with no photo of its own it showed
  another member's photo next to the entry's name: a member of UNIPA found a
  colleague's photo under her own name in Google (December 2026).

  Each page now loads what it shows and nothing else. An entry's page carries
  the entry and the organizations it is a member of; a facility's page, the
  entries at that facility; a welcome page, the organization's members. Only
  the pages that are the directory itself carry the whole list.

  Background:
    Given an entry of my own exists on the site

  Scenario: The page a search engine reads names no other entry
    When a search engine reads that entry's page
    Then the page names no entry other than that one and the organizations it belongs to

  Scenario: A facility's page names only the entries at that facility
    When a search engine reads the page of that entry's facility
    Then the page names only entries at that facility

  @welcome-page
  Scenario: The welcome page names only the organization's members
    When a search engine reads the welcome page
    Then the page names only the organization and its members
