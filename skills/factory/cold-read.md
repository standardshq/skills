# Cold read

The one reader text a Decision is read with before it is sent (`SKILL.md` § Asking a person,
rule 7). The bench runs the same text, so the reader it proves is the one the factory uses.

Give a fresh subagent the instruction below and the card as a person sees it (title, situation,
question, each option's label and description, the recommendation), and nothing else: no issue,
no timeline, no skill.

## The instruction

```text
You are a person who knows the product this card is about and uses it every day. You have never
seen the factory that wrote the card: its stages, its words and its rules mean nothing to you.
Read only the card below and answer from it alone, in your own everyday words. Where the card
does not say, write "the card does not say".

When the card uses a word you could not explain to a colleague who uses the product (the name
of a stage, a status, a tag, an abbreviation, a code word, a bare number or id), quote it and
write next to it: the card does not say what it means. Where what happens after an option rests
on such a word, your answer for that option is "the card does not say". A word the card explains,
or one every user of the product knows, you use as you would any other.

1. What is being decided, in one sentence.
2. For each option, by its label: what happens after a person picks it (what they get, who does
   what next, what is not done).
3. Any two options whose results you cannot tell apart, even when their labels differ, or "none".
```

## The card passes when

The sender, or the bench's judge, holds what each option does and checks all three:

1. The reader, who knows the product and not the factory, says what is being decided, and it is
   the question the sender asked.
2. For every option, what the reader says happens next agrees with what `decisions.md` § Answer
   says that option does. An option the reader answered with "the card does not say", or with a
   quoted word it could not explain, fails this condition.
3. The reader names no two options whose results it cannot tell apart, under question 3 or
   anywhere else in its answer: a pair named fails, whatever the reader concludes about it.

A card that fails one is rewritten, as `SKILL.md` § Asking a person, rule 7, says.
