Feature: The administrative entries table loads

  /web/entries lists every entry in the directory as a table, for
  administrators and superusers: who created each one, who owns it, when it
  was made and last changed, and why it was deactivated.

  This file exists because the page was built, unit-tested and component-tested
  without ever being opened in a browser. Twenty-three unit tests and eight
  component tests all passed while the page itself rendered nothing — the
  components were right and the page around them was not, and no test looked at
  the page.

  So these scenarios do the one thing the others cannot: load the real route
  against the real endpoint and check that rows appear.

  Scenario: A signed-out visitor is redirected to sign in
    Given I am signed out
    When I open "/web/entries"
    Then I am redirected to sign in for "/web/entries"

  Scenario: An administrator sees the table
    Given I am signed in with the role "administrator"
    When I open "/web/entries"
    Then the entries table is shown
    And the table lists at least one entry

  Scenario: The table shows the administrative columns
    Given I am signed in with the role "administrator"
    When I open "/web/entries"
    Then the entries table has a "Création" column
    And the entries table has a "Propriétaire" column

  Scenario: The selectors filter the table
    # The table is a different view over the addressbook's own filtering, not
    # a separate list: the search box, the commune, category and facility
    # selectors all narrow it. It was wired to the wrong derived value at
    # first — the one filtered by situation and active state but by none of
    # the selectors — so every control above the table did nothing.
    Given I am signed in with the role "administrator"
    When I open "/web/entries"
    And I search the entries for "Rochoy"
    Then the table lists fewer entries than before
    And the table lists at least one entry

  Scenario: The summary counts the entries
    Given I am signed in with the role "administrator"
    When I open "/web/entries"
    Then the summary shows a total count

  Scenario: The counts filter the table by state
    # A deactivated entry appears nowhere on the public site, so this page is
    # the only place to find one. The counts above the table are the control:
    # clicking one narrows the table to it, clicking it again goes back. No
    # separate segmented control, which would have repeated the same three
    # figures in a second row.
    Given I am signed in with the role "administrator"
    When I open "/web/entries"
    And I click the "actives" count
    Then the state filter shows it is active
    And the table lists at least one entry

  Scenario: The table lists every entry the directory holds
    # "At least one" above says the fetch worked; it does not say the page
    # shows the whole directory.
    #
    # The count comes from a raw Cypher query against neo4j -- the graph is the
    # only source of truth that does not share a code path with the page. An
    # earlier version of this scenario compared the table against
    # /api/v2/entries, which cannot catch a bug in that endpoint: on 14 Sep 2026
    # the ipa directory held 59 Entry nodes and the feed returned 41, and an
    # API-versus-table assertion would have passed on both numbers.
    #
    # Runs on the site with a base path. unipa is served under /annuaire behind
    # the WordPress that owns its root, and that is the one shape where a URL
    # the app builds can miss the prefix and reach WordPress instead -- so a
    # base-path bug shows up here and nowhere else.
    Given I am signed in with the role "administrator"
    When I open "/web/entries"
    Then the table lists every entry in the graph

  @entry-creation-flow @entry-type-edit
  Scenario: Editing an entry's contact details moves it to the top of the last-modified sort
    # The column is the date the backend computes for the entry's page, across the graph
    # and Postgres. A phone, email or website is a Postgres row, and adding one leaves the
    # graph node alone: the table used to combine the node's date, from the cached entries
    # list, with a contact date that a child's save never moved, so such an edit left the
    # entry where it was.
    #
    # Two fresh entries, so the scenario does not depend on the site's data: the one made
    # second is the more recently changed, until a website is added to the one made first.
    Given a person and a facility created by a staff member of this site
    And an entry for them as "ligne d'écoute", created by that staff member
    And another entry for them as "médecin généraliste", created by that staff member
    And I am signed in with the role "administrator"
    When I open "/web/entries"
    And I sort the table by "Modification"
    Then the first row of the table is the entry as "médecin généraliste"
    When a website is added to that entry
    And I reload the page
    And I sort the table by "Modification"
    Then the first row of the table is the entry as "ligne d'écoute"
