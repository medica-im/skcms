@contact-form
Feature: Writing to the organization from its contact page

  A site has no way to reach the people behind it except by copying an
  address. The contact page can show a form instead, and what is written is
  kept in the app and read there: email only rings the doorbell.

  Rule: The form is shown only when the site opened it, and only to those it is open to

    The site may open it before naming anyone to read it, and change its
    readers at any time: a message waits in the inbox, and whoever reads the
    inbox now reads every message in it, earlier ones included.

    Scenario: A closed form is not shown
      Given the site's contact form is closed
      And I am signed out
      When I open the contact page
      Then the contact form is not shown

    Scenario: A form open to everyone is shown to a visitor
      Given the site's contact form is open to "public", read by the "staff" test user
      And I am signed out
      When I open the contact page
      Then the contact form is shown

  Rule: A visitor must say who they are and how to answer, and is never taken for a member

    Anyone can type any name: a visitor's message says so, and its reader sees
    it as unverified. Only a signed-in account gives a verified name and role.

    Background:
      Given the site's contact form is open to "public", read by the "staff" test user

    Scenario: A visitor writes and the reader finds the message from an unverified sender
      Given I am signed out
      When I open the contact page
      And I fill in the contact form as "Jean Dupont" with the email "jean.dupont@e2e.example.org" and the message "Bonjour, une question sur vos horaires."
      And I send the message
      Then I am told the message was sent
      And the "staff" test user finds that message from an unverified sender named "Jean Dupont"

    Scenario: A message without a name is not sent
      Given I am signed out
      When I open the contact page
      And I fill in the contact form as "" with the email "jean.dupont@e2e.example.org" and the message "Bonjour"
      And I send the message
      Then I am asked to give my name

    Scenario: A signed-in member is not asked for a name, and the reader sees their role
      Given I am signed in with the role "administrator"
      When I open the contact page
      And I write the message "Bonjour, depuis mon compte." with the phone "06 12 34 56 78"
      And I send the message
      Then I am told the message was sent
      And the "staff" test user finds that message from a verified "administrator"
