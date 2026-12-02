Feature: An entry page tells machines what it is, from what the public may see

  Search engines and chat bots answer "find an IPA in Indre-et-Loire" from
  structured data (schema.org JSON-LD), not from the layout of a page. The page
  carries it for the entry: a person or an organization, with its name, its
  address, its contacts and its hours.

  It is built from what the public may see and from nothing else. A crawler is
  an anonymous visitor, but the page is built again in the browser of whoever
  opens it, and an administrator's browser holds the staff-only phone numbers
  too: if the tags took what the page was given rather than what is public, an
  administrator's browser would publish them to every tool that renders the
  page. Nothing in the page is cached: a number made private or an edited
  description is in the tags at the next request, and no stale copy lingers in
  an index for want of a purge.

  The tags sit in a script element, so a text that closes it must not be able
  to start another: an entry's description is written by the people answerable
  for it, and a page that ran what they typed would run it for every visitor.

  Background:
    Given an entry of my own exists on the site

  Scenario: The tags name the entry and its page
    When I open that entry's page
    Then its structured data names the entry and its page

  Scenario: A number open to everyone is in the tags and a number only staff may see is not
    Given that entry has the number "0102030405" open to everyone and the number "0699999999" for staff only
    When I open that entry's page
    Then its structured data gives the phone "0102030405"
    And its structured data does not contain "0699999999"

  Scenario: An administrator's page tells the same
    Given that entry has the number "0102030405" open to everyone and the number "0699999999" for staff only
    And I am signed in with the role "administrator"
    When I open that entry's page
    Then its structured data gives the phone "0102030405"
    And its structured data does not contain "0699999999"

  Scenario: A description that closes the script element stays inside the tags
    Given that entry's description is "Fermé</script><script>window.injected = true</script>"
    When I open that entry's page
    Then its structured data gives the description "Fermé</script><script>window.injected = true</script>"
    And nothing written in the description ran

  Scenario: The page has one description, not the site's and the entry's
    When I open that entry's page
    Then the page has exactly one meta description
