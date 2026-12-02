@entry-creation-flow @entry-type-edit @entry-access-facts
Feature: An entry says whether it is free and whether it is anonymous

  A parent looking for somewhere their teenager can go needs two answers before
  anything else: does it cost anything, and does it ask for a name. The page
  states both as short facts, and the people answerable for the entry (its
  creator or owner, administrators, superusers) say them from its page in edit
  mode.

  Each is one of three answers: yes, no, or not stated. Not stated is not "no":
  an entry that never said anything about its cost is unknown, not paying, so
  the page shows a fact only for a yes and shows nothing for the other two.

  The directory's list of entries is kept for a while and carries these facts for
  the search filters. A fact edited in the app must reach that list at once, or a
  visitor filtering on "gratuit" keeps seeing the old answer until the list
  expires.

  Background:
    Given a person and a facility created by a staff member of this site
    And an entry for them as "infirmière", created by that staff member

  Scenario: The creator says the entry is free, and the page shows it
    Given I am signed in with the role "staff"
    When I open that entry in edit mode
    And I say the entry is free: "Oui"
    Then the page shows the fact "Gratuit"

  Scenario Outline: An answer other than yes shows nothing
    Given I am signed in with the role "staff"
    When I open that entry in edit mode
    And I say the entry is free: "Oui"
    And I say the entry is free: "<answer>"
    Then the page shows no fact "Gratuit"

    Examples:
      | answer      |
      | Non         |
      | Non précisé |

  Scenario: The directory's list knows at once
    Given I am signed in with the role "staff"
    When I open that entry in edit mode
    And I say the entry is free: "Oui"
    Then the directory's list says that entry is free
