@mobile-menu
Feature: The phone menu

  On a phone the site's menu is a drawer, opened by the button at the start of the app bar.
  It opens under the bar, which stays visible above it, so the same button closes it again,
  turned into a cross while the menu is open. The bar's height is not fixed (a long title
  wraps, a demo banner adds a line), and a drawer opened from the top of the screen lost its
  first rows behind it, the way back home among them: the menu is placed where the bar ends,
  whatever its height.

  Scenario: The menu opens under the app bar, its first row in full view
    Given I browse on a phone
    When I open "/"
    And I open the phone menu
    Then the menu's first row starts below the app bar

  Scenario: The button that opened the menu closes it
    Given I browse on a phone
    When I open "/"
    And I open the phone menu
    And I press the menu button again
    Then the phone menu is closed

  Rule: The app bar is one row on a phone, the site's name included

    The bar holds the menu button, the name, and the visitor's controls. Signed in, those were
    five buttons with a caret each, and the name wrapped onto a second line, pushing the page
    down. On a phone each control is one centred icon of 44px with no caret, the account
    button carries sign-out, and the short name is used for everyone, cut with an ellipsis
    rather than wrapped.

    The account menu is the person's own (messages, guide, creating an entry, signing out);
    what an administrator does for the site is in the settings menu beside it, in three titled
    groups, so neither has to hold the other's entries.

    Scenario Outline: A signed-in administrator's bar is one row, its icons centred
      Given the screen is <width> px wide
      And I am signed in with the role "administrator"
      When I open "/"
      Then the app bar is one row
      And the site name is on one line
      And the icons of the app bar are centred in their buttons

      Examples:
        | width |
        | 360   |
        | 390   |

    Scenario: The account menu holds the person's own things, sign-out included
      Given the screen is 390 px wide
      And I am signed in with the role "administrator"
      When I open "/"
      And I open the account menu
      Then the account menu offers to sign out
      And the account menu offers "Messagerie"
      And the account menu does not offer "Toutes les entrées"

    Scenario: The settings menu holds the site's, in three groups
      Given the screen is 390 px wide
      And I am signed in with the role "administrator"
      When I open "/"
      And I open the settings menu
      Then the settings menu has the groups "Contenu", "Personnes" and "Site"
      And the settings menu offers "Toutes les entrées"
      And the settings menu offers "Utilisateurs"
      And the settings menu offers "Annuaires"

    Scenario: A staff member has no settings menu
      Given the screen is 390 px wide
      And I am signed in with the role "staff"
      When I open "/"
      Then there is no settings menu

    Scenario: A visitor's bar is one row too
      Given the screen is 360 px wide
      And I am signed out
      When I open "/"
      Then the app bar is one row
      And the site name is on one line
      And the icons of the app bar are centred in their buttons
