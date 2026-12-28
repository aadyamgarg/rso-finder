import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import {
  EMPTY_REVIEW,
  averageRating,
  postProblem,
  ratingDistribution,
  reportProblem,
  reviewProblem,
  type Discussion,
  type DiscussionApi,
  type Review,
} from "../lib/clubDiscussion";
import { ClubDiscussion } from "./ClubDiscussion";

const NOW = "2026-11-28T12:00:00Z";
const LATER = "2026-11-29T12:00:00Z";

/** Someone else's anonymous review. */
function othersReview(change: Partial<Review> = {}): Review {
  return {
    ...EMPTY_REVIEW, id: "r0", rating: 2, text: "Lots of meetings.", author: null, helpful: 0, voted: false, reported: false,
    createdAt: NOW, updatedAt: NOW, mine: false, ...change,
  };
}

/** An in-memory stand-in for Supabase: one club, where everything posted is "mine". */
function fakeApi(start: Partial<Discussion> = {}): DiscussionApi {
  const discussion: Discussion = { rsoId: "rso-1", agreedGuidelines: true, reviews: [], questions: [], ...start };
  let nextId = 1;
  const id = () => `id-${nextId++}`;
  const author = (showName: boolean) => (showName ? "Jordan · Sophomore" : null);
  const post = (showName: boolean) => ({
    id: id(), author: author(showName), showName, createdAt: NOW, updatedAt: NOW, mine: true, reported: false,
  });
  const findQuestion = (questionId: string) => discussion.questions.find((question) => question.id === questionId)!;
  const findAnswer = (answerId: string) =>
    discussion.questions.flatMap((question) => question.answers).find((answer) => answer.id === answerId)!;
  return {
    load: async () => structuredClone(discussion),
    async saveReview(_rsoId, input) {
      const author = input.showName ? "Jordan · Sophomore" : null;
      const mine = discussion.reviews.find((review) => review.mine);
      if (mine) Object.assign(mine, input, { author, updatedAt: "2026-11-29T12:00:00Z" });
      else discussion.reviews.unshift({ ...input, id: id(), author, helpful: 0, voted: false, reported: false, createdAt: NOW, updatedAt: NOW, mine: true });
    },
    async setHelpful(reviewId, helpful) {
      const review = discussion.reviews.find((each) => each.id === reviewId)!;
      review.voted = helpful;
      review.helpful += helpful ? 1 : -1;
    },
    async deleteReview(reviewId) {
      discussion.reviews = discussion.reviews.filter((review) => review.id !== reviewId);
    },
    async ask(_rsoId, question, showName) {
      discussion.questions.unshift({ ...post(showName), question, answers: [] });
    },
    async editQuestion(questionId, question, showName) {
      Object.assign(findQuestion(questionId), { question, showName, author: author(showName), updatedAt: LATER });
    },
    async deleteQuestion(questionId) {
      discussion.questions = discussion.questions.filter((question) => question.id !== questionId);
    },
    async answer(questionId, answer, showName) {
      findQuestion(questionId).answers.push({ ...post(showName), answer, helpful: 0, voted: false });
    },
    async editAnswer(answerId, answer, showName) {
      Object.assign(findAnswer(answerId), { answer, showName, author: author(showName), updatedAt: LATER });
    },
    async deleteAnswer(answerId) {
      for (const question of discussion.questions) {
        question.answers = question.answers.filter((answer) => answer.id !== answerId);
      }
    },
    async agreeToGuidelines() {
      discussion.agreedGuidelines = true;
    },
    async report(kind, postId) {
      const posts = [...discussion.reviews, ...discussion.questions, ...discussion.questions.flatMap((q) => q.answers)];
      const target = posts.find((each) => each.id === postId)!;
      if (target.reported) throw new Error(`You've already reported this ${kind}.`);
      target.reported = true;
    },
    async setAnswerHelpful(answerId, helpful) {
      const answer = findAnswer(answerId);
      answer.voted = helpful;
      answer.helpful += helpful ? 1 : -1;
    },
  };
}

describe("ClubDiscussion", () => {
  test("writing a review with aspects and your name updates the summary and list without a refresh", async () => {
    const user = userEvent.setup();
    render(<ClubDiscussion clubSlug="acm" clubName="ACM" api={fakeApi({ reviews: [othersReview()] })} />);

    expect(await screen.findByText("Lots of meetings.")).toBeInTheDocument();
    expect(screen.getByText("Anonymous student")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /write a review/i }));
    const form = screen.getByRole("form", { name: "Review ACM" });
    await user.click(within(within(form).getByRole("radiogroup", { name: "Overall rating" })).getByRole("radio", { name: /^4 stars/ }));
    await user.type(within(form).getByLabelText("Your review"), "Great projects and friendly people.");
    await user.click(within(within(form).getByRole("radiogroup", { name: "Learning opportunities" })).getByRole("radio", { name: /^5 stars/ }));
    await user.click(within(form).getByRole("radio", { name: "Heavy" }));
    await user.click(within(form).getByLabelText("Post anonymously"));
    await user.click(within(form).getByRole("button", { name: "Post review" }));

    const card = (await screen.findByText("Great projects and friendly people.")).closest("li")!;
    expect(within(card).getByText("Jordan · Sophomore")).toBeInTheDocument();
    expect(within(card).getByText(/learning opportunities/i)).toBeInTheDocument();
    expect(within(card).getByText("Heavy")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Review posted.");
    expect(screen.getByText("3.0")).toBeInTheDocument();
    expect(screen.getByText("2 reviews")).toBeInTheDocument();
    expect(screen.getByLabelText("4 stars: 1 review")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /write a review/i })).not.toBeInTheDocument();
  });

  test("editing your review keeps what you wrote and saves the change", async () => {
    const user = userEvent.setup();
    const mine = othersReview({ id: "m1", text: "Pretty good club overall.", rating: 3, mine: true });
    render(<ClubDiscussion clubSlug="acm" clubName="ACM" api={fakeApi({ reviews: [mine] })} />);

    await user.click(await screen.findByRole("button", { name: /edit/i }));
    const box = screen.getByLabelText("Your review");
    expect(box).toHaveValue("Pretty good club overall.");
    await user.clear(box);
    await user.type(box, "Even better after a semester.");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Even better after a semester.")).toBeInTheDocument();
    expect(screen.getByText(/\(edited\)/)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Review updated.");
  });

  test("a review needs stars and a few words before it can be posted", async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    const save = vi.spyOn(api, "saveReview");
    render(<ClubDiscussion clubSlug="acm" clubName="ACM" api={api} />);

    expect(await screen.findByText(/no reviews yet/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /write a review/i }));
    await user.click(screen.getByRole("button", { name: "Post review" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Pick an overall rating");
    await user.click(within(screen.getByRole("radiogroup", { name: "Overall rating" })).getByRole("radio", { name: /^5 stars/ }));
    await user.type(screen.getByLabelText("Your review"), "Fun");
    await user.click(screen.getByRole("button", { name: "Post review" }));
    expect(screen.getByRole("alert")).toHaveTextContent("at least 10 characters");
    expect(save).not.toHaveBeenCalled();
  });

  test("Helpful counts a vote and a second tap takes it back", async () => {
    const user = userEvent.setup();
    render(<ClubDiscussion clubSlug="acm" clubName="ACM" api={fakeApi({ reviews: [othersReview({ helpful: 2 })] })} />);

    await user.click(await screen.findByRole("button", { name: "Helpful (2)" }));
    const voted = await screen.findByRole("button", { name: "Helpful (3)" });
    expect(voted).toHaveAttribute("aria-pressed", "true");
    await user.click(voted);
    expect(await screen.findByRole("button", { name: "Helpful (2)" })).toHaveAttribute("aria-pressed", "false");
  });

  test("with no questions, Scout invites the first one", async () => {
    const user = userEvent.setup();
    render(<ClubDiscussion clubSlug="acm" clubName="ACM" api={fakeApi()} />);
    await user.click(await screen.findByRole("tab", { name: /questions/i }));
    expect(screen.getByText(/no questions yet! be the first to ask something about acm/i)).toBeInTheDocument();
  });

  test("asking anonymously, opening the question, and answering with your name", async () => {
    const user = userEvent.setup();
    render(<ClubDiscussion clubSlug="acm" clubName="ACM" api={fakeApi()} />);
    await user.click(await screen.findByRole("tab", { name: /questions/i }));

    await user.click(screen.getByRole("button", { name: /ask a question/i }));
    await user.type(screen.getByLabelText("Your question about ACM"), "Do I need to know how to code?");
    expect(screen.getByLabelText("Post anonymously")).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Post question" }));

    const card = await screen.findByRole("button", { name: /do i need to know how to code/i });
    expect(within(card).getByText("Anonymous student")).toBeInTheDocument();
    expect(within(card).getByText("0 answers")).toBeInTheDocument();
    await user.click(card);

    expect(screen.getByRole("heading", { name: "Do I need to know how to code?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /answer this question/i }));
    await user.type(screen.getByLabelText("Your answer"), "Nope, beginners welcome");
    await user.click(screen.getByLabelText("Post anonymously"));
    await user.click(screen.getByRole("button", { name: "Post answer" }));

    const answer = (await screen.findByText("Nope, beginners welcome")).closest("li")!;
    expect(within(answer).getByText("Jordan · Sophomore")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "1 answer" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /all questions/i }));
    expect(screen.getByText("1 answer")).toBeInTheDocument();
  });

  test("editing your own question shows the change and marks it edited", async () => {
    const user = userEvent.setup();
    const mine = { id: "q1", question: "When are meetings?", author: null, showName: false, createdAt: NOW,
      updatedAt: NOW, mine: true, reported: false, answers: [] };
    render(<ClubDiscussion clubSlug="acm" clubName="ACM" api={fakeApi({ questions: [mine] })} />);
    await user.click(await screen.findByRole("tab", { name: /questions/i }));
    await user.click(screen.getByRole("button", { name: /when are meetings/i }));

    await user.click(screen.getByRole("button", { name: /edit/i }));
    const box = screen.getByLabelText("Edit your question");
    await user.clear(box);
    await user.type(box, "When and where are meetings?");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("heading", { name: "When and where are meetings?" })).toBeInTheDocument();
    expect(screen.getByText(/\(edited\)/)).toBeInTheDocument();
  });

  test("someone else's answer can be marked helpful once, and the most helpful answer comes first", async () => {
    const user = userEvent.setup();
    const answer = (id: string, text: string, helpful: number) => ({
      id, answer: text, author: null, showName: false, createdAt: NOW, updatedAt: NOW, mine: false, helpful, voted: false,
      reported: false,
    });
    const question = { id: "q1", question: "Is it fun?", author: "Sam · Junior", showName: true, createdAt: NOW,
      updatedAt: NOW, mine: false, reported: false, answers: [answer("a1", "It's okay.", 0), answer("a2", "Best club ever!", 2)] };
    render(<ClubDiscussion clubSlug="acm" clubName="ACM" api={fakeApi({ questions: [question] })} />);
    await user.click(await screen.findByRole("tab", { name: /questions/i }));
    expect(screen.getByText("2 helpful")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /is it fun/i }));

    const [first] = screen.getAllByText(/okay|best club/i);
    expect(first).toHaveTextContent("Best club ever!");
    await user.click(screen.getByRole("button", { name: "Helpful (0)" }));
    expect(await screen.findByRole("button", { name: "Helpful (1)" })).toHaveAttribute("aria-pressed", "true");
  });

  test("a first post asks the student to agree to the community guidelines, then opens the form", async () => {
    const user = userEvent.setup();
    const api = fakeApi({ agreedGuidelines: false });
    const agree = vi.spyOn(api, "agreeToGuidelines");
    render(<ClubDiscussion clubSlug="acm" clubName="ACM" api={api} />);

    await user.click(await screen.findByRole("button", { name: /write a review/i }));
    const guidelines = screen.getByRole("region", { name: "Community guidelines" });
    expect(within(guidelines).getByText(/be kind/i)).toBeInTheDocument();
    expect(screen.queryByLabelText("Your review")).not.toBeInTheDocument();
    await user.click(within(guidelines).getByRole("button", { name: /i agree/i }));

    expect(await screen.findByLabelText("Your review")).toBeInTheDocument();
    expect(agree).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("region", { name: "Community guidelines" })).not.toBeInTheDocument();
  });

  test("agreeing doesn't crash in browsers whose smooth scrolling returns a promise", async () => {
    // Chrome's scrollIntoView returns a promise. The guidelines panel once handed it to React as
    // its clean-up, and closing the panel after "I agree" turned the whole page white.
    const scroll = vi.fn(() => Promise.resolve());
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { value: scroll, configurable: true });
    try {
      const user = userEvent.setup();
      render(<ClubDiscussion clubSlug="acm" clubName="ACM" api={fakeApi({ agreedGuidelines: false })} />);
      await user.click(await screen.findByRole("tab", { name: /questions/i }));
      await user.click(screen.getByRole("button", { name: /ask a question/i }));
      expect(scroll).toHaveBeenCalled();
      await user.click(screen.getByRole("button", { name: /i agree/i }));
      expect(await screen.findByLabelText("Your question about ACM")).toBeInTheDocument();
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
    }
  });

  test("reporting someone's review needs a reason, then shows it as reported", async () => {
    const user = userEvent.setup();
    const api = fakeApi({ reviews: [othersReview()] });
    const report = vi.spyOn(api, "report");
    render(<ClubDiscussion clubSlug="acm" clubName="ACM" api={api} />);

    await user.click(await screen.findByRole("button", { name: /report/i }));
    await user.click(screen.getByRole("button", { name: "Send report" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Pick a reason.");
    await user.click(screen.getByLabelText("Spam or ads"));
    await user.click(screen.getByRole("button", { name: "Send report" }));

    expect(await screen.findByText("Reported")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^report$/i })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/a moderator will take a look/i);
    expect(report).toHaveBeenCalledWith("review", "r0", "spam", "");
  });

  test("your own posts have no Report button", async () => {
    render(<ClubDiscussion clubSlug="acm" clubName="ACM"
      api={fakeApi({ reviews: [othersReview({ mine: true, text: "My own thoughts here." })] })} />);
    expect(await screen.findByText("My own thoughts here.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /report/i })).not.toBeInTheDocument();
  });

  test("when loading fails, it says so and Try again reloads", async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    const load = vi.spyOn(api, "load").mockRejectedValueOnce(new Error("Network down."));
    render(<ClubDiscussion clubSlug="acm" clubName="ACM" api={api} />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Network down.");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/no reviews yet/i)).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(2);
  });
});

describe("review and post rules", () => {
  test("the average is to one decimal place, and missing with no reviews", () => {
    expect(averageRating([])).toBeNull();
    expect(averageRating([{ rating: 5 }, { rating: 4 }, { rating: 4 }])).toBe("4.3");
  });

  test("the distribution counts each star level, five first", () => {
    expect(ratingDistribution([{ rating: 5 }, { rating: 5 }, { rating: 1 }])).toEqual([
      { stars: 5, count: 2 }, { stars: 4, count: 0 }, { stars: 3, count: 0 }, { stars: 2, count: 0 }, { stars: 1, count: 1 },
    ]);
  });

  test("aspect ratings are optional but must be 1 to 5", () => {
    const valid = { ...EMPTY_REVIEW, rating: 4, text: "Solid club, met great people." };
    expect(reviewProblem(valid)).toBeNull();
    expect(reviewProblem({ ...valid, workload: 6 })).toBe("Ratings go from 1 to 5.");
  });

  test("a report needs a reason, and \"Something else\" needs a few words", () => {
    expect(reportProblem(null, "")).toBe("Pick a reason.");
    expect(reportProblem("other", "  ")).toMatch(/what's wrong/);
    expect(reportProblem("spam", "")).toBeNull();
    expect(reportProblem("abusive", "x".repeat(501))).toMatch(/under 500/);
  });

  test("blank and too-long posts are refused", () => {
    expect(postProblem("   ", 1000, "question")).toBe("Type your question first.");
    expect(postProblem("x".repeat(1001), 1000, "question")).toMatch(/under 1000/);
    expect(postProblem("Is it fun?", 1000, "question")).toBeNull();
  });
});
