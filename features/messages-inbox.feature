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
      And the first message shows the role "Administrateur"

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

    Scenario: Someone who is not a reader has no inbox
      Given a message from the visitor "Jean Dupont" saying "Confidentiel."
      And I am signed in with the role "registered"
      When I open my messages
      Then I read no inbox

  Rule: An administrator sees the activity, never the content

    Scenario: The activity is listed without the message or its sender
      Given a message from the visitor "Jean Dupont" saying "Texte secret."
      And I am signed in with the role "administrator"
      When I open the messaging settings
      Then the activity lists the message
      And the page shows neither "Texte secret." nor "Jean Dupont"
