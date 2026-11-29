Feature: Administrators find a user by what they remember, or by role

  /web/users lists every user of the site, which is hundreds on the larger ones: an
  administrator looking for one person, or for the people who hold a role, scrolled. The list
  now has a search over name and email, and a role filter.

  * The search ignores case and accents, as the invitations list's does: an address is
    remembered as typed, a name as spoken.
  * The role is in the address (?role=), so the back button, a reload and a link sent to a
    colleague keep it. The typed term stays on the page.
  * Export to Listmonk acts on the users the list shows: a filter that hid a person from the
    list must not leave them in the file.
  * A row opens the user wherever it is clicked: the eye button it replaces was a small target at
    the far end of the row, away from the name being read. The row is still one real link, named
    after the user, so a new tab and a screen reader work as on any link. In export mode the click
    picks the row instead: a stray click there must not leave the selection behind.

  The scenarios use the site's test users, whose roles and addresses are fixed
  (e2e-<role>@example.test), so they hold whatever else the site has.

  Scenario: Searching for part of an address lists the user and hides the others
    Given I am signed in with the role "administrator"
    When I open "/web/users"
    And I search the users for "e2e-staff"
    Then the list shows "e2e-staff@example.test"
    And the list does not show "e2e-administrator@example.test"

  Scenario: The search ignores case and accents
    Given I am signed in with the role "administrator"
    When I open "/web/users"
    And I search the users for "E2E-STÂFF"
    Then the list shows "e2e-staff@example.test"

  Scenario: A search that matches nobody says so
    Given I am signed in with the role "administrator"
    When I open "/web/users"
    And I search the users for "zzzz-nobody"
    Then no user is listed

  Scenario: Choosing a role lists only the users who hold it
    Given I am signed in with the role "administrator"
    When I open "/web/users"
    And I filter the users by the role "Administrateur"
    Then the list shows "e2e-administrator@example.test"
    And the list does not show "e2e-staff@example.test"
    And the address names the role "administrator"

  Scenario: The role survives a reload
    Given I am signed in with the role "administrator"
    When I open "/web/users?role=staff"
    Then the list shows "e2e-staff@example.test"
    And the list does not show "e2e-administrator@example.test"

  Scenario: The search and the role combine
    Given I am signed in with the role "administrator"
    When I open "/web/users"
    And I filter the users by the role "Équipier"
    And I search the users for "e2e-administrator"
    Then no user is listed

  Scenario: On a phone, the search and the roles are in reach
    Given I am signed in with the role "administrator"
    And I browse on a phone
    When I open "/web/users"
    And I filter the users by the role "Équipier"
    And I search the users for "e2e-staff"
    Then the list shows "e2e-staff@example.test"

  Scenario: Export acts on the users the list shows
    Given I am signed in with the role "superuser"
    When I open "/web/users"
    And I filter the users by the role "Administrateur"
    And I switch on the export to Listmonk
    Then the export selection counts exactly the users shown

  Scenario: Clicking anywhere on a row opens the user's page
    Given I am signed in with the role "administrator"
    When I open "/web/users"
    Then the row of "e2e-staff@example.test" is one link, named after the user
    When I click the address "e2e-staff@example.test" in the list
    Then the page of "e2e-staff@example.test" opens

  Scenario: On a phone, the end of the row opens the user too
    Given I am signed in with the role "administrator"
    And I browse on a phone
    When I open "/web/users"
    And I click the end of the row of "e2e-staff@example.test"
    Then the page of "e2e-staff@example.test" opens

  Scenario: In export mode, clicking a row picks it and stays on the list
    Given I am signed in with the role "superuser"
    When I open "/web/users"
    And I switch on the export to Listmonk
    And I click the address "e2e-staff@example.test" in the list
    Then the row of "e2e-staff@example.test" is no longer picked
    And I am still on the list of users
