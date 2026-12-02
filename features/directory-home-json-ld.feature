@directory-page
Feature: The directory page tells machines whose directory it is

  A search engine or a chat bot that lands on the directory needs to know what the
  page is and who publishes it: the structured data names the page, the organization
  and its logo.

  It does not list the entries. Each is already a link in the page, a line of the
  sitemap and a page of its own with its own structured data, so a list here would be
  a fourth copy that every visitor downloads, for a rich result no search engine gives
  a directory of people.

  The filters of the directory live in the address (?types=, ?communes=). Anyone can
  type or mangle one, and the page reads them while the server renders it: a value
  that does not parse must mean no filter. It used to be an exception, so a crawler
  that followed such a link got a 500 for the whole directory.

  Scenario: The page is a page of the directory, published by the organization
    When I look at the directory page
    Then its structured data is a page of the directory published by an organization
    And its structured data lists no entry

  Scenario Outline: A mangled filter in the address is no filter
    When I look at the directory page with the filter "<filter>"
    Then the directory answers and shows its entries

    Examples:
      | filter           |
      | ?types=abc       |
      | ?communes=abc    |
      | ?types=5         |
      | ?communes=[1     |
