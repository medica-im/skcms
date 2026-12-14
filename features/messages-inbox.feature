@messages-inbox
Feature: Reading the messages sent to the site

  A message is read by the people the site named as readers and nobody else.
  No role grants it: an administrator who is not a reader sees how many
  messages arrive and in what state, never what they say or who wrote them,
  because the person who runs the site must not read a professional's mail.

  Background:
    Given the site's contact form is open to "public", read by the "staff" test user

  Rule: A message says where it came from, who wrote it and when

    A reader must tell at a glance a signed-in colleague from a visitor who
    typed a name, so a visitor is flagged in words, colour and icon.

    Scenario: A visitor's message is marked unverified, with its origin and date
      Given a message from the visitor "Jean Dupont" saying "Bonjour, une question."
      And I am signed in with the role "staff"
      When I open my messages
      Then the first message is from "Jean Dupont" and marked unverified
      And it says it came from the site's contact page
      When I open the first message
      Then I am warned the sender is not verified
      And the message shows when it was sent

    Scenario: A signed-in colleague's message is marked verified, with their role
      Given a message from the signed-in "Marie Durand", an "administrator", saying "Bonjour."
      And I am signed in with the role "staff"
      When I open my messages
      Then the first message is from "Marie Durand" and marked verified
      And the first message shows the role "Admin"

  Rule: A link in a message is shown but never followable

    A message is the sender's text, and the sender may be hostile.

    Scenario: A link is shown as text with a warning
      Given a message from the visitor "Jean Dupont" saying "Voir https://evil.example/x merci"
      And I am signed in with the role "staff"
      When I open my messages
      And I open the first message
      Then the link "https://evil.example/x" is shown but is not a link
      And I am warned the message contains links

  Rule: Only the readers read, and a reader may delete

    Scenario: A reader deletes a message
      Given a message from the visitor "Jean Dupont" saying "À supprimer."
      And I am signed in with the role "staff"
      When I open my messages
      And I open the first message
      And I delete it and confirm
      Then one message less is listed

    Scenario: Someone who is not a reader never sees the site's messages
      Given a message from the visitor "Jean Dupont" saying "Confidentiel."
      And I am signed in with the role "registered"
      When I open my messages
      Then no folder of the site's messages is offered
      And the page shows neither "Confidentiel." nor "Jean Dupont"

  Rule: An administrator sees the activity, never the content

    Scenario: The activity is listed without the message or its sender
      Given a message from the visitor "Jean Dupont" saying "Texte secret."
      And I am signed in with the role "administrator"
      When I open the messaging settings
      Then the activity lists the message
      And the page shows neither "Texte secret." nor "Jean Dupont"

  Rule: Each member's notification choices live in their own folder

    A new message is emailed to its readers until they turn that off, for each place their
    messages come from; while it is, they choose whether the email carries the message or
    only says there is one. Only what applies to them is offered. The choices are made once,
    so they sit in the settings folder and not in the way of the list.

    Scenario: A reader finds them under « Réglages », not in the list
      Given the site offers direct messages
      And I am signed in with the role "staff"
      When I open my messages
      Then the notification choice is not in the list
      When I open the settings folder
      Then direct messages are on and emailed to me
      And I can choose whether that email includes the message

  Rule: A member who turns direct messages off neither receives nor sends them

    Turned off, they disappear from the list of members to write to and lose « Nouveau
    message »; only the switch is left in their settings. Their entries' contact forms and the
    site's contact page are not direct messages and stay as they are. The dashboard says so.

    Scenario: Turning direct messages off leaves only the switch, and no new message
      Given the site offers direct messages
      And I am signed in with the role "staff"
      When I open my messages
      And I open the settings folder
      And I turn direct messages off
      Then no email choice for direct messages is offered
      And I cannot start a new message
      When I open my messages
      Then the messaging says direct messages are off and leads to the settings
      When I open my dashboard on a screen of 1280 by 900 pixels
      Then my dashboard says direct messages are off

  Rule: On a phone a message opens full screen and stays open

    Opening a message marks it seen, which reloads the list behind it. That reload must not
    close the message the reader just opened, and both the arrow and the phone's own back
    button return to the list.

    Scenario: A tapped message stays open until the reader goes back
      Given a message from the visitor "Jean Dupont" saying "Une question."
      And I am signed in with the role "staff"
      And I use a phone
      When I open my messages
      And I tap the first message
      Then the message stays open
      When I press the arrow to go back
      Then the list is shown again

    Scenario: The phone's back button returns to the list and stays on the page
      Given a message from the visitor "Jean Dupont" saying "Une question."
      And I am signed in with the role "staff"
      And I use a phone
      When I open my messages
      And I tap the first message
      And I press the phone's back button
      Then the list is shown again
      And I am still on my messages

  Rule: Messages are kept in folders, and each kind has its own Indésirables

    Like a mail client: « Tous les messages » lists every inbox a reader reads, and one folder
    per kind of inbox (Page contact, Fiches, Messages directs) narrows it. Each kind keeps its
    own Indésirables, so held-back messages of one kind never hide among another's, and the
    number beside it counts those not looked at yet. On a phone the folders are a drawer from
    the left, so the list keeps the whole screen.

    Scenario: A kind's Indésirables narrows the list and « Tous les messages » brings everything back
      Given I am signed in with the role "staff"
      When I open my messages
      And I open the Indésirables of the contact page
      Then I am told what lands there
      When I open all the messages
      Then everything is listed again

    Scenario: On a phone the folders are a drawer, and back returns to the folder read before
      Given I am signed in with the role "staff"
      And I use a phone
      When I open my messages
      And I open the folders
      And I open the Indésirables of the contact page
      Then I am told what lands there
      And the folders are closed
      When I press the phone's back button
      Then everything is listed again
