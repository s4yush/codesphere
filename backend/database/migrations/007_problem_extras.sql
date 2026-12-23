ALTER TABLE problems
    ADD COLUMN tags TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN hints TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN editorial TEXT NOT NULL DEFAULT '';

CREATE INDEX problems_tags_idx ON problems USING GIN (tags);

CREATE TABLE bookmarks (
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    problem_id BIGINT NOT NULL REFERENCES problems (id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, problem_id)
);

UPDATE problems SET
    tags = ARRAY['math'],
    hints = ARRAY['Read both numbers from the same line.', 'Use a 64 bit integer type, the sum can exceed 32 bits.'],
    editorial = 'Read the two integers and print their sum. The values go up to 10^9 each, so the sum can reach 2 x 10^9. Use long in Java, long long in C and C++. Python and JavaScript BigInt handle it directly.'
WHERE slug = 'sum-of-two-numbers';

UPDATE problems SET
    tags = ARRAY['string', 'two-pointers'],
    hints = ARRAY['You can build the answer by reading the string from the last character to the first.'],
    editorial = 'Swap characters from both ends moving inward, or iterate from the end and append. Both take O(n) time. Most languages also have a built in reverse.'
WHERE slug = 'reverse-a-string';

UPDATE problems SET
    tags = ARRAY['stack', 'string'],
    hints = ARRAY['The most recent unclosed bracket must be closed first.', 'Which data structure gives you the most recent item first?'],
    editorial = 'Use a stack. Push every opening bracket. For a closing bracket, the stack must be non empty and its top must be the matching opener, otherwise print false. At the end the stack must be empty. Time O(n), space O(n).'
WHERE slug = 'valid-parentheses';

UPDATE problems SET
    tags = ARRAY['basics'],
    hints = ARRAY['Output must match exactly, including the comma and the exclamation mark.'],
    editorial = 'Print the text exactly. In Python print("Hello, World!"), in C printf("Hello, World!\n").'
WHERE slug = 'print-hello-world';
