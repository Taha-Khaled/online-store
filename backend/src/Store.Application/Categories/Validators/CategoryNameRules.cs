using FluentValidation;

namespace Store.Application.Categories.Validators;

/// <summary>Category name rule shared by create and rename (research R10): 2–100 characters after trimming.</summary>
public static class CategoryNameRules
{
    public const int MinLength = 2;
    public const int MaxLength = 100;

    public static IRuleBuilderOptions<T, string?> ValidCategoryName<T>(this IRuleBuilder<T, string?> rule) =>
        rule.NotEmpty().Length(MinLength, MaxLength);
}
