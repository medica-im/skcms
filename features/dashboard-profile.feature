@dashboard-profile
Feature: A member's dashboard

  The dashboard is where a member sees who the site thinks they are. Part of that
  comes from their Google account and is changed there; the rest belongs to this
  site and is theirs to change. The two are shown apart so nobody wonders why
  editing one does not change the other, and messaging is the first thing on the
  screen because it is what most people come back for.

  Rule: Messaging is on the first screen, whatever the screen

    Scenario Outline: The link to the messaging is visible without scrolling
      Given I am signed in with the role "staff"
      When I open my dashboard on a screen of <width> by <height> pixels
      Then the link to the messaging is on the first screen

      Examples:
        | width | height |
        | 360   | 640    |
        | 390   | 844    |
        | 768   | 1024   |
        | 1440  | 900    |

  Rule: What Google owns is shown apart from what belongs to the site

    Scenario: Two labelled panels
      Given I am signed in with the role "staff"
      When I open my dashboard on a screen of 1280 by 900 pixels
      Then the Google panel shows my Google name and email
      And the site panel shows my display name and my role

    Scenario: Changing the site name does not change the Google name
      Given I am signed in with the role "staff"
      And I open my dashboard on a screen of 1280 by 900 pixels
      When I change my display name to "Équipier E2E"
      Then my dashboard shows the display name "Équipier E2E"
      And the Google panel still shows my Google name

  Rule: Direct messages are accepted until a member opts out

    Scenario: A member who never chose accepts them
      Given the site offers direct messages
      And I am signed in with the role "staff"
      When I open my dashboard on a screen of 1280 by 900 pixels
      Then the box accepting direct messages is checked
