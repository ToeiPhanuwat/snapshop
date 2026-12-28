package com.snapshop.service.importing;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

class SimilarNamesTest {

	/** Name groups of the real catalog, so the words are as common or as rare as they are there. */
	static final List<String> CATALOG = List.of(
			"Dr.PONG U9.9 RENEWAL CREAM 50g",
			"Dr.PONG U9.9 Renewal Cream 25g",
			"Dr.PONG CalmMEA 1.5 Soothing Cream",
			"Dr.PONG activeIN 15 ml Dr.PONG activeIN 15 ml. Dr.PONG activeIN 15 ml.",
			"Dr.PONG activeIN Serum 15 ml",
			"Dr.PONG activeIN™ Series Serum",
			"Dr.PONG activeIN™ Series Serum 15 ml",
			"Dr.PONG 100,000 mg Collagen Dipeptide Plus Ceramide from Rice Extract and VitaminC",
			"Dr.PONG 100,000mg Collagen Dipeptide Plus",
			"Dr.PONG Undenatured collagen type II 40 mg",
			"DR.PONG ACNE ACE CUSHION NO.01 15G.",
			"Dr.PONG ACNE ACE LONGWEAR CUSHION",
			"Dr.PONG ACNE ACE AIRY BRUSH CONCEALER",
			"Dr.PONG CoQ10 30 mg Coenzyme Q10 plus vitamin E",
			"Dr.PONG ASTAXANTHIN MINI 6 MG PLUS VITAMIN E",
			"DR.PONG ACNE CLEAR TONER 100 ML.",
			"Dr.PONG Zinc Bisglycinate",
			"Dr.PONG BEAUTY BOOSTER");

	final SimilarNames names = new SimilarNames(CATALOG);

	@Test
	void sizeAndLetterCaseDoNotTellProductsApart() {
		assertThat(similarTo("Dr.PONG U9.9 Renewal Cream")).containsExactly(
				"Dr.PONG U9.9 RENEWAL CREAM 50g", "Dr.PONG U9.9 Renewal Cream 25g");
	}

	@Test
	void extraWordsOnOneSideStillMatch() {
		assertThat(similarTo("Dr.PONG Collagen Dipeptide 100,000 mg")).containsExactly(
				"Dr.PONG 100,000 mg Collagen Dipeptide Plus Ceramide from Rice Extract and VitaminC",
				"Dr.PONG 100,000mg Collagen Dipeptide Plus");
		assertThat(similarTo("Dr.PONG Acne Ace Cushion")).containsExactly(
				"DR.PONG ACNE ACE CUSHION NO.01 15G.", "Dr.PONG ACNE ACE LONGWEAR CUSHION");
	}

	@Test
	void aNameWithoutTheTrademarkSignMatchesOneWithoutTheOtherWords() {
		assertThat(similarTo("Dr.PONG activeIN Serum (รวมสูตร)")).contains(
				"Dr.PONG activeIN 15 ml Dr.PONG activeIN 15 ml. Dr.PONG activeIN 15 ml.", "Dr.PONG activeIN Serum 15 ml");
	}

	@Test
	void sharingOnlyCommonWordsIsNotSimilar() {
		assertThat(similarTo("Dr.PONG BEAUTY BOOSTER")).containsExactly("Dr.PONG BEAUTY BOOSTER");
		assertThat(similarTo("Dr.PONG Zinc Bisglycinate")).containsExactly("Dr.PONG Zinc Bisglycinate");
		assertThat(similarTo("Dr.PONG CoQ10 30 mg Coenzyme Q10 plus vitamin E"))
				.containsExactly("Dr.PONG CoQ10 30 mg Coenzyme Q10 plus vitamin E");
	}

	@Test
	void namesWithNothingButWordsEveryGroupHasMatchNothing() {
		assertThat(similarTo("Dr.PONG 15 ml x3")).isEmpty();
		assertThat(similarTo("")).isEmpty();
	}

	@Test
	void aKeywordWithOnlyAFewGroupsStillTellsThemApart() {
		SimilarNames few = new SimilarNames(List.of("Brand Gel 10 g", "Brand Mask"));
		assertThat(few.similar("Brand Gel 30 g", "Brand Gel 10 g")).isTrue();
		assertThat(few.similar("Brand Gel 30 g", "Brand Mask")).isFalse();
	}

	@Test
	void theClosestNameSharesMostWordsShadeAndSizeIncluded() {
		String item = "DR.PONG แอคเน่เอซ คุชชั่น NO.02 15กรัม DR.PONG ACNE ACE CUSHION NO.02 15G.";
		assertThat(closestFirst(item, "DR.PONG ACNE ACE CUSHION NO.01 15G.", "Dr.PONG ACNE ACE LONGWEAR CUSHION",
				"DR.PONG ACNE ACE CUSHION NO.02 15G.")).containsExactly("DR.PONG ACNE ACE CUSHION NO.02 15G.",
						"DR.PONG ACNE ACE CUSHION NO.01 15G.", "Dr.PONG ACNE ACE LONGWEAR CUSHION");
	}

	@Test
	void wordsThatOnlyOneNameHasMakeItLessClose() {
		assertThat(closestFirst("Brand Gel", "Brand Gel Plus Ceramide", "Brand Gel")).containsExactly("Brand Gel",
				"Brand Gel Plus Ceramide");
		assertThat(SimilarNames.closeness("Brand Gel", "BRAND gel!")).isEqualTo(1);
		assertThat(SimilarNames.closeness("Brand Gel", "Other Mask")).isZero();
		assertThat(SimilarNames.closeness("", "")).isZero();
	}

	private static List<String> closestFirst(String name, String... others) {
		return Stream.of(others).sorted(Comparator.comparingDouble((String o) -> SimilarNames.closeness(name, o)).reversed())
				.toList();
	}

	private List<String> similarTo(String name) {
		return CATALOG.stream().filter(other -> names.similar(name, other)).toList();
	}

}
