Feature: Signing out is in the user menu

  Signed in, the end of the app bar carries the user menu and, on a wide screen, sign out
  beside it as a button of its own. Two buttons for one person's account read as two
  separate things, and they drifted apart: sign out sat 5px off the menu's label, then took
  a second 44px of a phone's bar, then was a menu entry on a phone only.

  Signing out is one entry of the user menu, the last of the person's own things, on every
  screen. The bar holds the one account button.

  Scenario Outline: Sign out is an entry of the user menu, not a button of the bar
    Given the screen is <width> px wide
    And I am signed in with the role "staff"
    When I open "/"
    Then the app bar has no sign out button of its own
    When I open the account menu
    Then the account menu offers to sign out

    Examples:
      | width |
      | 390   |
      | 1280  |
