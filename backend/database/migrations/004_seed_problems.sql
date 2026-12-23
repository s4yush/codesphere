INSERT INTO problems (slug, title, category_id, difficulty, statement, input_format, output_format, constraints_text, time_limit_ms)
VALUES
(
    'sum-of-two-numbers',
    'Sum of Two Numbers',
    (SELECT id FROM categories WHERE slug = 'problem-solving'),
    'easy',
    'Read two integers and print their sum.',
    'One line with two space separated integers a and b.',
    'A single integer: a + b.',
    '-1000000000 <= a, b <= 1000000000',
    2000
),
(
    'reverse-a-string',
    'Reverse a String',
    (SELECT id FROM categories WHERE slug = 'dsa'),
    'easy',
    'Read a string and print it reversed.',
    'One line containing a string of lowercase letters.',
    'The reversed string.',
    '1 <= length <= 100000',
    2000
),
(
    'valid-parentheses',
    'Valid Parentheses',
    (SELECT id FROM categories WHERE slug = 'dsa'),
    'medium',
    'Given a string made only of the characters ( ) [ ] { }, print true if every bracket is closed by the same type in the correct order, otherwise print false.',
    'One line containing the bracket string.',
    'Print true or false.',
    '1 <= length <= 100000',
    2000
),
(
    'print-hello-world',
    'Print Hello World',
    (SELECT id FROM categories WHERE slug = 'language'),
    'easy',
    'Print the text Hello, World! exactly as written, followed by a newline.',
    'There is no input.',
    'Hello, World!',
    '',
    2000
);

INSERT INTO test_cases (problem_id, input, expected_output, is_sample, position)
SELECT p.id, v.input, v.expected_output, v.is_sample, v.position
FROM problems p
JOIN (VALUES
    ('sum-of-two-numbers', E'3 5\n', E'8\n', TRUE, 1),
    ('sum-of-two-numbers', E'-10 4\n', E'-6\n', TRUE, 2),
    ('sum-of-two-numbers', E'1000000000 1000000000\n', E'2000000000\n', FALSE, 3),
    ('sum-of-two-numbers', E'0 0\n', E'0\n', FALSE, 4),
    ('reverse-a-string', E'hello\n', E'olleh\n', TRUE, 1),
    ('reverse-a-string', E'a\n', E'a\n', FALSE, 2),
    ('reverse-a-string', E'codesphere\n', E'erehpsedoc\n', FALSE, 3),
    ('valid-parentheses', E'()[]{}\n', E'true\n', TRUE, 1),
    ('valid-parentheses', E'(]\n', E'false\n', TRUE, 2),
    ('valid-parentheses', E'([{}])\n', E'true\n', FALSE, 3),
    ('valid-parentheses', E'((\n', E'false\n', FALSE, 4),
    ('print-hello-world', E'', E'Hello, World!\n', TRUE, 1)
) AS v (slug, input, expected_output, is_sample, position) ON v.slug = p.slug;
