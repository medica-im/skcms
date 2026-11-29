@user-invitation-link
Feature: A user's page links to the invitation they signed in with

  An administrator reading a user's page asks how the person got there: who invited them, when,
  with which role. The invitation has its own page, so the user's page links to it.

  The graph ties an invitation to the user, not to one of their accounts, so the link is in the
  user's card.

  The link is offered only when the invitation is still there and belongs to this site. A user is
  one person across every site of the backend, matched by email, so the invitation they first
  signed in with may be another site's, and an invitation can have been deleted since: a link to
  either would lead to a page that is not found. Instead the card says no invitation was found,
  so a missing button is not mistaken for a page still loading or a feature that is not there.

  Scenario: The user's card links to their invitation
    Given I am signed in with the role "administrator"
    And a user who signed in with an invitation of this site
    When I open that user's page
    Then the user's card links to that invitation
    When I follow the link to the invitation
    Then the invitation's page opens

  Scenario: A user whose invitation was deleted has no link, and the card says so
    Given I am signed in with the role "administrator"
    And a user whose invitation has since been deleted
    When I open that user's page
    Then the user's card says no invitation was found

  Scenario: A user who signed in with no recorded invitation has no link, and the card says so
    Given I am signed in with the role "administrator"
    And a user with no recorded invitation
    When I open that user's page
    Then the user's card says no invitation was found
