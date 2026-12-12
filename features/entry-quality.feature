@entry-creation-flow @entry-type-edit @entry-quality
Feature: An entry says what it is missing

  An entry is made in steps, and an incomplete one is worth more than none; but a ligne
  d'écoute with no phone number is a line nobody can call, and a page with no description
  says nothing of what the service offers. Nothing blocks an edit: the directory checks its
  entries against rules by type and by what they offer (backend directory/quality.py) and
  says what is missing:

  * to whoever may fix an entry, at the top of its page in edit mode, the entry's owner or
    creator, administrators and superusers; what is missing comes first;
  * to administrators and superusers, for the whole directory, on one page, rule by rule,
    each with the entries to fix.

  The box on an entry page is a setting of the entry's directory, off until a superuser turns
  it on, because the rules are still being settled and a directory decides when its entries
  are ready to be told what they miss. When on, it is shown to superusers only, to
  administrators and up, or to the entry's owner or creator and up: the backend refuses anyone
  else, so the box can never be read past the setting. The report for the whole directory is
  not affected: it is for administrators and superusers whatever the setting.

  Background:
    Given a person and a facility created by a staff member of this site

  Scenario: A superuser sees what the entry is missing, and each fix removes its line
    Given the directory shows the quality box to "superuser"
    And an entry for them as "ligne d'écoute", owned by that staff member
    And I am signed in with the role "superuser"
    When I open that entry in edit mode
    Then the quality box says "Ligne d'écoute sans numéro de téléphone"
    And the quality box says "Pas de présentation"
    When I write the description "Écoute gratuite et anonyme, sans rendez-vous."
    Then the quality box no longer says "Pas de présentation"
    And the quality box says "Ligne d'écoute sans numéro de téléphone"

  Scenario: A directory that has not turned the box on shows it to nobody, a superuser included
    Given the directory shows the quality box to "off"
    And an entry for them as "ligne d'écoute", owned by that staff member
    And I am signed in with the role "superuser"
    When I open that entry in edit mode
    Then there is no quality box

  Scenario: When the directory says so, the entry's owner sees the box
    Given the directory shows the quality box to "owner"
    And an entry for them as "ligne d'écoute", owned by that staff member
    And I am signed in with the role "staff"
    When I open that entry in edit mode
    Then the quality box says "Ligne d'écoute sans numéro de téléphone"

  Scenario: Reserved to administrators, the owner does not see the box
    Given the directory shows the quality box to "administrator"
    And an entry for them as "ligne d'écoute", owned by that staff member
    And I am signed in with the role "staff"
    When I open that entry in edit mode
    Then there is no quality box

  Scenario: Outside edit mode the page says nothing of what is missing
    Given the directory shows the quality box to "superuser"
    And an entry for them as "ligne d'écoute", owned by that staff member
    And I am signed in with the role "superuser"
    When I look at that entry without editing
    Then there is no quality box

  Scenario: An administrator reads the directory's problems, rule by rule
    Given an entry for them as "ligne d'écoute", created by that staff member
    And I am signed in with the role "administrator"
    When I open the quality report
    Then the report lists that entry under "Ligne d'écoute sans numéro de téléphone"
