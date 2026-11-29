using FluentValidation;
using Store.Application.Products.Requests;

namespace Store.Application.Products.Validators;

/// <summary>Admin product list rules (research R4). Runs on the query after its search is trimmed.</summary>
public sealed class AdminProductListQueryValidator : AbstractValidator<AdminProductListQuery>
{
    public const int MaxPageSize = 100;
    public const int MaxSearchLength = 100;

    public AdminProductListQueryValidator()
    {
        RuleFor(query => query.Sort)
            .IsEnumName(typeof(AdminProductSort), caseSensitive: false)
            .WithMessage("Sort must be one of: newest, nameAsc, nameDesc, priceAsc, priceDesc.");
        RuleFor(query => query.Search)
            .MaximumLength(MaxSearchLength)
            .WithMessage($"Search must be {MaxSearchLength} characters or fewer.");
        RuleFor(query => query.Page).GreaterThanOrEqualTo(1);
        RuleFor(query => query.PageSize).InclusiveBetween(1, MaxPageSize);
    }
}
